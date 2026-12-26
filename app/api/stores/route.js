import { handler, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { aliasList } from '@/lib/rows';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({
  stores: await db.q('SELECT * FROM etl_stores WHERE user_id = $1 ORDER BY canonical', [user.id]),
}));
export const POST = handler(db, async ({ user, body }) => {
  const canonical = str(body.canonical, 80);
  if (!canonical) throw fail(400, 'Give the store a standard name.');
  const s = await db.one(
    'INSERT INTO etl_stores (user_id, canonical, aliases) VALUES ($1,$2,$3) ON CONFLICT (user_id, canonical) DO NOTHING RETURNING *',
    [user.id, canonical, JSON.stringify(aliasList(body.aliases))],
  );
  if (!s) throw fail(409, 'That store is already on your list.');
  return { store: s };
});
