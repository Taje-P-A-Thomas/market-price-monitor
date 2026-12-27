import { handler, int, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { aliasList } from '@/lib/rows';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const canonical = str(body.canonical, 80);
  if (!canonical) throw fail(400, 'Give the store a standard name.');
  try {
    const s = await db.one(
      'UPDATE etl_stores SET canonical=$1, aliases=$2 WHERE id=$3 AND user_id=$4 RETURNING *',
      [canonical, JSON.stringify(aliasList(body.aliases)), int(params.id), user.id],
    );
    if (!s) throw fail(404, 'Store not found.');
    return { store: s };
  } catch (e) {
    if (/** @type {Error & { code?: string }} */ (e).code === '23505')
      throw fail(409, 'Another store already has that name.');
    throw e;
  }
});
export const DELETE = handler(db, async ({ user, params }) => {
  const r = await db.q('DELETE FROM etl_stores WHERE id = $1 AND user_id = $2 RETURNING id', [
    int(params.id),
    user.id,
  ]);
  if (!r.length) throw fail(404, 'Store not found.');
  return { ok: true };
});
