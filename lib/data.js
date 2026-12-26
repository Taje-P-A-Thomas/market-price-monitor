import { db } from './db.js';
export const plain = (x) => JSON.parse(JSON.stringify(x));
export const listDatasets = (uid) =>
  db.q(
    'SELECT id, name, source, row_count, created_at, (SELECT count(*)::int FROM etl_runs r WHERE r.dataset_id = d.id) AS runs FROM etl_datasets d WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
    [uid],
  );
export const listPipelines = (uid) =>
  db.q('SELECT * FROM etl_pipelines WHERE user_id = $1 ORDER BY is_default DESC, id', [uid]);
export const listRuns = (uid, limit = 100) =>
  db.q(
    'SELECT id, dataset_id, dataset_name, pipeline_name, rows_in, rows_out, outliers, ms, quality_before, quality_after, created_at FROM etl_runs WHERE user_id = $1 ORDER BY id DESC LIMIT $2',
    [uid, limit],
  );
export const listStores = (uid) =>
  db.q('SELECT * FROM etl_stores WHERE user_id = $1 ORDER BY canonical', [uid]);
export const listProducts = (uid) =>
  db.q('SELECT * FROM etl_products WHERE user_id = $1 ORDER BY category, name', [uid]);
export const ownRun = (uid, id) =>
  db.one('SELECT * FROM etl_runs WHERE id = $1 AND user_id = $2', [id, uid]);

export async function getRun(uid, id) {
  const run = await ownRun(uid, id);
  if (!run) return null;
  const [outliers, preview, summary] = await Promise.all([
    db.q(
      "SELECT src, store, product, price_jmd::float AS price_jmd, to_char(day,'YYYY-MM-DD') AS day, why FROM etl_clean_rows WHERE run_id = $1 AND outlier ORDER BY product, price_jmd",
      [id],
    ),
    db.q(
      "SELECT src, store, product, category, price_jmd::float AS price_jmd, to_char(day,'YYYY-MM-DD') AS day, outlier FROM etl_clean_rows WHERE run_id = $1 ORDER BY id LIMIT 100",
      [id],
    ),
    db.q(
      'SELECT store, count(*)::int AS n, avg(price_jmd)::float AS avg FROM etl_clean_rows WHERE run_id = $1 GROUP BY store ORDER BY store',
      [id],
    ),
  ]);
  return { run, outliers, preview, summary };
}

// BI view of one run: weekly averages per category and product, store baskets, price changes.
export async function dashboard(uid, runId) {
  const run = runId
    ? await ownRun(uid, runId)
    : await db.one('SELECT * FROM etl_runs WHERE user_id = $1 ORDER BY id DESC LIMIT 1', [uid]);
  if (!run) return null;
  const weekly = await db.q(
    `SELECT to_char(date_trunc('week', day), 'YYYY-MM-DD') AS wk, category, product, store, avg(price_jmd)::float AS avg, count(*)::int AS n
    FROM etl_clean_rows WHERE run_id = $1 AND day IS NOT NULL AND price_jmd IS NOT NULL AND NOT outlier GROUP BY 1,2,3,4 ORDER BY 1`,
    [run.id],
  );
  const outliers = await db.q(
    "SELECT store, product, price_jmd::float AS price_jmd, to_char(day,'YYYY-MM-DD') AS day, why FROM etl_clean_rows WHERE run_id = $1 AND outlier ORDER BY day DESC LIMIT 50",
    [run.id],
  );
  const products = await listProducts(uid);
  return { run, weekly, outliers, products };
}
