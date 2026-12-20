import { requireUser } from '@pillar/core/auth';
import { db } from '@/lib/db';
import { listRuns, plain } from '@/lib/data';
import Runs from '@/components/Runs';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  return <Runs initial={plain(await listRuns(user.id))} />;
}
