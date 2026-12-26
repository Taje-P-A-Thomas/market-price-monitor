import { handler, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { alertPct } from '@/lib/rows';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({
  products: await db.q('SELECT * FROM etl_products WHERE user_id = $1 ORDER BY category, name', [
    user.id,
  ]),
}));
export const POST = handler(db, async ({ user, body }) => {
  const name = str(body.name, 80);
  if (!name) throw fail(400, 'Give the product a name.');
  const p = await db.one(
    'INSERT INTO etl_products (user_id, name, category, alert_pct) VALUES ($1,$2,$3,$4) ON CONFLICT (user_id, name) DO NOTHING RETURNING *',
    [user.id, name, str(body.category, 40) || 'Other', alertPct(body.alert_pct)],
  );
  if (!p) throw fail(409, 'That product is already on your list.');
  return { product: p };
});
