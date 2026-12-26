import { handler, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { runPipeline } from '@/lib/pipeline';
export const dynamic = 'force-dynamic';
// Dry run: shows what a pipeline would do, without loading anything.
export const POST = handler(db, async ({ user, body }) => {
  const ds = await db.one('SELECT rows FROM etl_datasets WHERE id = $1 AND user_id = $2', [
    int(body.dataset_id),
    user.id,
  ]);
  if (!ds) throw fail(404, 'Dataset not found.');
  const [stores, products] = await Promise.all([
    db.q('SELECT canonical, aliases FROM etl_stores WHERE user_id = $1', [user.id]),
    db.q('SELECT name, category FROM etl_products WHERE user_id = $1', [user.id]),
  ]);
  const r = runPipeline(ds.rows, stores, products, body.config);
  return {
    log: r.log,
    before: r.before,
    after: r.after,
    rows_in: ds.rows.length,
    rows_out: r.rows.length,
    outliers: r.outliers.length,
    config: r.config,
    sample: r.outliers.slice(0, 8).map((o) => ({
      store: o.store,
      product: o.product,
      price_jmd: o.price_jmd,
      day: o.day,
      why: o.why,
    })),
  };
});
