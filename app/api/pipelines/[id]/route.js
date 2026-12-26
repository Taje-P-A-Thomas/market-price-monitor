import { handler, int, str, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { cleanConfig } from '@/lib/pipeline';
export const dynamic = 'force-dynamic';
export const PATCH = handler(db, async ({ user, params, body }) => {
  const id = int(params.id);
  const cur = await db.one('SELECT * FROM etl_pipelines WHERE id = $1 AND user_id = $2', [
    id,
    user.id,
  ]);
  if (!cur) throw fail(404, 'Preset not found.');
  const name = body.name != null ? str(body.name, 80) : cur.name;
  if (!name) throw fail(400, 'Give the preset a name.');
  return await db.tx(async (c) => {
    if (body.is_default)
      await c.query('UPDATE etl_pipelines SET is_default = FALSE WHERE user_id = $1', [user.id]);
    const p = (
      await c.query(
        'UPDATE etl_pipelines SET name=$1, config=$2, is_default = is_default OR $3, updated_at=now() WHERE id=$4 RETURNING *',
        [name, body.config ? cleanConfig(body.config) : cur.config, !!body.is_default, id],
      )
    ).rows[0];
    return { pipeline: p };
  });
});
export const DELETE = handler(db, async ({ user, params }) => {
  return await db.tx(async (c) => {
    const r = (
      await c.query(
        'DELETE FROM etl_pipelines WHERE id = $1 AND user_id = $2 RETURNING is_default',
        [int(params.id), user.id],
      )
    ).rows;
    if (!r.length) throw fail(404, 'Preset not found.');
    // Keep one preset marked as the default.
    if (r[0].is_default)
      await c.query(
        'UPDATE etl_pipelines SET is_default = TRUE WHERE id = (SELECT id FROM etl_pipelines WHERE user_id = $1 ORDER BY id LIMIT 1)',
        [user.id],
      );
    return { ok: true };
  });
});
