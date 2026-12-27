import { notFound } from 'next/navigation';
import { requireUser } from '@pillar/core/auth';
import { db } from '@/lib/db';
import { getRun, plain } from '@/lib/data';
import RunDetail from '@/components/RunDetail';
export const dynamic = 'force-dynamic';
/** @param {Pick<import('@pillar/core/meta').PageProps, 'params'>} props */
export default async function Page({ params }) {
  const user = await requireUser(db);
  const id = Number((await params).id);
  const r = Number.isInteger(id) ? await getRun(user.id, id) : null;
  if (!r) notFound();
  return <RunDetail data={plain(r)} />;
}
