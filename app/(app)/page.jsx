import { requireUser } from '@pillar/core/auth';
import { db } from '@/lib/db';
import { dashboard, listRuns, plain } from '@/lib/data';
import Dashboard from '@/components/Dashboard';
export const dynamic = 'force-dynamic';
/** @param {Pick<import('@pillar/core/meta').PageProps, 'searchParams'>} props */
export default async function Page({ searchParams }) {
  const user = await requireUser(db);
  const sp = await searchParams;
  const [d, runs] = await Promise.all([
    dashboard(user.id, Number(sp?.run) || null),
    listRuns(user.id, 30),
  ]);
  return <Dashboard data={plain(d)} runs={plain(runs)} />;
}
