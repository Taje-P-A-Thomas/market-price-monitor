import { handler, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { listPipelines } from '@/lib/data';
import { cleanConfig } from '@/lib/pipeline';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({ pipelines: await listPipelines(user.id) }));
export const POST = handler(db, async ({ user, body }) => {
  const name = str(body.name, 80);
  if (!name) throw fail(400, 'Give the preset a name.');
  const n = await db.one('SELECT count(*)::int AS n FROM etl_pipelines WHERE user_id = $1', [
    user.id,
  ]);
  if (n.n >= 30) throw fail(400, 'You can keep up to 30 presets.');
  return {
    pipeline: await db.one(
      'INSERT INTO etl_pipelines (user_id, name, config) VALUES ($1,$2,$3) RETURNING *',
      [user.id, name, cleanConfig(body.config)],
    ),
  };
});
