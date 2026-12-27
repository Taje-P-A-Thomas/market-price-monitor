import { handler, int, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { alertPct } from '@/lib/rows';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const name = str(body.name, 80);
  if (!name) throw fail(400, 'Give the product a name.');
  try {
    const p = await db.one(
      'UPDATE etl_products SET name=$1, category=$2, alert_pct=$3 WHERE id=$4 AND user_id=$5 RETURNING *',
      [name, str(body.category, 40) || 'Other', alertPct(body.alert_pct), int(params.id), user.id],
    );
    if (!p) throw fail(404, 'Product not found.');
    return { product: p };
  } catch (e) {
    if (/** @type {Error & { code?: string }} */ (e).code === '23505')
      throw fail(409, 'Another product already has that name.');
    throw e;
  }
});
export const DELETE = handler(db, async ({ user, params }) => {
  const r = await db.q('DELETE FROM etl_products WHERE id = $1 AND user_id = $2 RETURNING id', [
    int(params.id),
    user.id,
  ]);
  if (!r.length) throw fail(404, 'Product not found.');
  return { ok: true };
});
