import { handler, int, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { getRun } from '@/lib/data';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user, params }) => {
  const r = await getRun(user.id, int(params.id));
  if (!r) throw fail(404, 'Run not found.');
  return r;
});
export const DELETE = handler(db, async ({ user, params }) => {
  const r = await db.q('DELETE FROM etl_runs WHERE id = $1 AND user_id = $2 RETURNING id', [
    int(params.id),
    user.id,
  ]);
  if (!r.length) throw fail(404, 'Run not found.');
  return { ok: true };
});
