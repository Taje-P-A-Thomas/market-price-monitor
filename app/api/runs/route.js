import { handler, int, str, fail } from '@pillar/core/route';
import { db, loadRun } from '@/lib/db';
import { listRuns } from '@/lib/data';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({ runs: await listRuns(user.id) }));
// Run a pipeline on a dataset and load the cleaned rows. Body: { dataset_id, pipeline_id } or { dataset_id, config, name }.
export const POST = handler(db, async ({ user, body }) => {
  const ds = await db.one(
    'SELECT id, name, rows FROM etl_datasets WHERE id = $1 AND user_id = $2',
    [int(body.dataset_id), user.id],
  );
  if (!ds) throw fail(404, 'Dataset not found.');
  let pipeline;
  if (body.pipeline_id != null) {
    pipeline = await db.one(
      'SELECT name, config FROM etl_pipelines WHERE id = $1 AND user_id = $2',
      [int(body.pipeline_id), user.id],
    );
    if (!pipeline) throw fail(404, 'Preset not found.');
  } else pipeline = { name: str(body.name, 80) || 'Custom', config: body.config || {} };
  const run = await db.tx(async (c) => {
    const r = await loadRun(c, user.id, ds, pipeline);
    // Keep the 60 most recent runs per user; older cleaned rows go with them.
    await c.query(
      'DELETE FROM etl_runs WHERE user_id = $1 AND id NOT IN (SELECT id FROM etl_runs WHERE user_id = $1 ORDER BY id DESC LIMIT 60)',
      [user.id],
    );
    return r;
  });
  return { run };
});
