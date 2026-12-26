import { handler, int, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user, params, url }) => {
  const d = await db.one(
    'SELECT id, name, source, row_count, created_at, rows FROM etl_datasets WHERE id = $1 AND user_id = $2',
    [int(params.id), user.id],
  );
  if (!d) throw fail(404, 'Dataset not found.');
  const limit = Math.min(500, Number(url.searchParams.get('limit')) || 200);
  return { dataset: { ...d, rows: d.rows.slice(0, limit) } };
});
export const PATCH = handler(db, async ({ user, params, body }) => {
  const name = str(body.name, 120);
  if (!name) throw fail(400, 'Give the dataset a name.');
  const d = await db.one(
    'UPDATE etl_datasets SET name = $1, source = coalesce($2, source) WHERE id = $3 AND user_id = $4 RETURNING id, name, source, row_count, created_at',
    [name, body.source != null ? str(body.source, 200) : null, int(params.id), user.id],
  );
  if (!d) throw fail(404, 'Dataset not found.');
  return { dataset: d };
});
export const DELETE = handler(db, async ({ user, params }) => {
  const r = await db.q('DELETE FROM etl_datasets WHERE id = $1 AND user_id = $2 RETURNING id', [
    int(params.id),
    user.id,
  ]);
  if (!r.length) throw fail(404, 'Dataset not found.');
  return { ok: true };
});
