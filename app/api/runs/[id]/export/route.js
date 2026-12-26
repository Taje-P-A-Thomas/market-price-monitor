import { handler, int, fail } from '@pillar/core/route';
import { toCSV } from '@pillar/core/fmt';
import { db } from '@/lib/db';
import { ownRun } from '@/lib/data';
export const dynamic = 'force-dynamic';
// The cleaned table as CSV.
export const GET = handler(db, async ({ user, params }) => {
  const run = await ownRun(user.id, int(params.id));
  if (!run) throw fail(404, 'Run not found.');
  const rows = await db.q(
    "SELECT src, store, product, category, price_jmd::float AS price_jmd, to_char(day,'YYYY-MM-DD') AS day, outlier, why FROM etl_clean_rows WHERE run_id = $1 ORDER BY id",
    [run.id],
  );
  const csv = toCSV([
    [
      'source_row',
      'store',
      'product',
      'category',
      'price_jmd',
      'date',
      'outlier',
      'outlier_reason',
    ],
    ...rows.map((r) => [
      r.src,
      r.store,
      r.product,
      r.category,
      r.price_jmd,
      r.day,
      r.outlier ? 'yes' : 'no',
      r.why,
    ]),
  ]);
  return new Response(csv, {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="clean-run-${run.id}.csv"`,
    },
  });
});
