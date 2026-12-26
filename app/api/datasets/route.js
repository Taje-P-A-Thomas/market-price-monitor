import { handler, str, num, fail } from '@pillar/core/route';
import { db } from '@/lib/db';
import { listDatasets } from '@/lib/data';
import { cleanUpload } from '@/lib/rows';
import { sampleFeed } from '@/lib/sample';
export const dynamic = 'force-dynamic';
export const GET = handler(db, async ({ user }) => ({ datasets: await listDatasets(user.id) }));
export const POST = handler(db, async ({ user, body }) => {
  const n = await db.one('SELECT count(*)::int AS n FROM etl_datasets WHERE user_id = $1', [
    user.id,
  ]);
  if (n.n >= 40) throw fail(400, 'You can keep up to 40 datasets. Delete an old one first.');
  let rows,
    name = str(body.name, 120),
    source = str(body.source, 200);
  if (body.sample) {
    const weeks = Math.round(Math.min(26, Math.max(2, num(body.weeks, 8))));
    rows = sampleFeed({ seed: Math.floor(Math.random() * 1e6), weeks });
    name = name || `Sample feed, ${weeks} weeks`;
    source = source || 'Generated sample feed from 5 fictional stores';
  } else rows = cleanUpload(body.rows);
  if (!name) throw fail(400, 'Give the dataset a name.');
  const dataset = await db.one(
    'INSERT INTO etl_datasets (user_id, name, source, rows, row_count) VALUES ($1,$2,$3,$4,$5) RETURNING id, name, source, row_count, created_at',
    [user.id, name, source, JSON.stringify(rows), rows.length],
  );
  return { dataset: { ...dataset, runs: 0 } };
});
