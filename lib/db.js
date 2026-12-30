import { createDb } from '@pillar/core/db';
import { OWNED } from './owned.js';
import { STORES, PRODUCTS, sampleFeed } from './sample.js';
import { runPipeline, DEFAULT_CONFIG } from './pipeline.js';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS etl_stores (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES etl_users(id) ON DELETE CASCADE,
  canonical TEXT NOT NULL, aliases JSONB NOT NULL DEFAULT '[]', UNIQUE (user_id, canonical));
CREATE TABLE IF NOT EXISTS etl_products (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES etl_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, category TEXT NOT NULL DEFAULT 'Other', alert_pct REAL, UNIQUE (user_id, name));
CREATE TABLE IF NOT EXISTS etl_datasets (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES etl_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, source TEXT NOT NULL DEFAULT '', rows JSONB NOT NULL, row_count INT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS etl_pipelines (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES etl_users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, config JSONB NOT NULL, is_default BOOLEAN NOT NULL DEFAULT FALSE, updated_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS etl_runs (id SERIAL PRIMARY KEY, user_id INT NOT NULL REFERENCES etl_users(id) ON DELETE CASCADE,
  dataset_id INT REFERENCES etl_datasets(id) ON DELETE SET NULL, dataset_name TEXT NOT NULL, pipeline_name TEXT NOT NULL DEFAULT 'Custom',
  config JSONB NOT NULL, log JSONB NOT NULL, quality_before JSONB NOT NULL, quality_after JSONB NOT NULL,
  rows_in INT NOT NULL, rows_out INT NOT NULL, outliers INT NOT NULL, ms INT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS etl_clean_rows (id BIGSERIAL PRIMARY KEY, run_id INT NOT NULL REFERENCES etl_runs(id) ON DELETE CASCADE,
  src INT NOT NULL, store TEXT NOT NULL, product TEXT NOT NULL, category TEXT NOT NULL, price_jmd NUMERIC(12,2), day DATE, outlier BOOLEAN NOT NULL DEFAULT FALSE, why TEXT);
CREATE INDEX IF NOT EXISTS etl_clean_rows_run ON etl_clean_rows (run_id);
`;

/**
 * Runs a pipeline over a dataset and saves the run and its clean rows.
 * @param {import('@pillar/core/db').PgClient} c
 * @param {number} uid
 * @param {{ id: number, name: string, rows: import('./types.js').RawRow[] }} ds
 * @param {{ name: string, config: Record<string, unknown> }} pipeline
 */
export async function loadRun(c, uid, ds, pipeline) {
  const stores = (
    await c.query('SELECT canonical, aliases FROM etl_stores WHERE user_id = $1', [uid])
  ).rows;
  const products = (
    await c.query('SELECT name, category FROM etl_products WHERE user_id = $1', [uid])
  ).rows;
  const res = runPipeline(ds.rows, stores, products, pipeline.config);
  const run = (
    await c.query(
      `INSERT INTO etl_runs (user_id, dataset_id, dataset_name, pipeline_name, config, log, quality_before, quality_after, rows_in, rows_out, outliers, ms)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        uid,
        ds.id,
        ds.name,
        pipeline.name,
        res.config,
        JSON.stringify(res.log),
        res.before,
        res.after,
        ds.rows.length,
        res.rows.length,
        res.outliers.length,
        res.ms,
      ],
    )
  ).rows[0];
  // Load step: bulk insert the cleaned rows in chunks.
  const t0 = Date.now();
  for (let i = 0; i < res.rows.length; i += 500) {
    const chunk = res.rows.slice(i, i + 500);
    /** @type {string[]} */
    const vals = [];
    /** @type {unknown[]} */
    const args = [];
    chunk.forEach((r, j) => {
      const b = j * 9;
      vals.push(
        `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9})`,
      );
      args.push(
        run.id,
        r.src,
        r.store || '(blank)',
        r.product || '(blank)',
        r.category,
        r.price_jmd,
        r.day,
        !!r.outlier,
        r.why || null,
      );
    });
    await c.query(
      `INSERT INTO etl_clean_rows (run_id, src, store, product, category, price_jmd, day, outlier, why) VALUES ${vals.join(',')}`,
      args,
    );
  }
  const log = [
    ...res.log.slice(0, -1),
    {
      step: 'load',
      text: `${res.rows.length} clean rows loaded into the database in ${Date.now() - t0} ms`,
      level: 'ok',
    },
  ];
  await c.query('UPDATE etl_runs SET log = $1 WHERE id = $2', [JSON.stringify(log), run.id]);
  return { ...run, log };
}

/** @type {import('@pillar/core/db').SeedUser} */
export async function seedUser(c, uid) {
  for (const [canon, al] of STORES)
    await c.query('INSERT INTO etl_stores (user_id, canonical, aliases) VALUES ($1,$2,$3)', [
      uid,
      canon,
      JSON.stringify(al),
    ]);
  for (const [name, cat] of PRODUCTS)
    await c.query(
      'INSERT INTO etl_products (user_id, name, category, alert_pct) VALUES ($1,$2,$3,$4)',
      [uid, name, cat, cat === 'Protein' ? 4 : 5],
    );
  const p1 = (
    await c.query(
      'INSERT INTO etl_pipelines (user_id, name, config, is_default) VALUES ($1,$2,$3,TRUE) RETURNING *',
      [uid, 'Standard clean', DEFAULT_CONFIG],
    )
  ).rows[0];
  const p2 = (
    await c.query(
      'INSERT INTO etl_pipelines (user_id, name, config) VALUES ($1,$2,$3) RETURNING *',
      [uid, 'Strict (remove outliers)', { ...DEFAULT_CONFIG, method: 'z', k: 1, action: 'remove' }],
    )
  ).rows[0];
  const raw = {
    ...DEFAULT_CONFIG,
    normalise: false,
    parse_price: false,
    dates: false,
    dedupe: false,
    drop_missing: false,
    outliers: false,
  };
  const p3 = { name: 'Raw load, no cleaning', config: raw };
  const feed = sampleFeed({ seed: 7 });
  const ds = (
    await c.query(
      'INSERT INTO etl_datasets (user_id, name, source, rows, row_count) VALUES ($1,$2,$3,$4,$5) RETURNING *',
      [
        uid,
        'Grocery prices, 12 weeks (sample)',
        'Generated sample feed from 5 fictional stores',
        JSON.stringify(feed),
        feed.length,
      ],
    )
  ).rows[0];
  const ds2rows = sampleFeed({ seed: 21, weeks: 4 });
  await c.query(
    'INSERT INTO etl_datasets (user_id, name, source, rows, row_count) VALUES ($1,$2,$3,$4,$5)',
    [
      uid,
      'Grocery prices, last 4 weeks (sample)',
      'Generated sample feed, second scrape',
      JSON.stringify(ds2rows),
      ds2rows.length,
    ],
  );
  await loadRun(c, uid, ds, p3);
  await loadRun(c, uid, ds, p2);
  await loadRun(c, uid, ds, p1);
}
export const db = createDb({
  app: 'etl-market-monitor',
  prefix: 'etl_',
  schema: SCHEMA,
  seedUser,
  owned: OWNED,
});
/** @template X @param {X} x @returns {X} */
export const plain = (x) => JSON.parse(JSON.stringify(x));
