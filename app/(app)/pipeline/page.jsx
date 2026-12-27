import { requireUser } from '@pillar/core/auth';
import { db } from '@/lib/db';
import { listDatasets, listPipelines, plain } from '@/lib/data';
import Pipeline from '@/components/Pipeline';
export const dynamic = 'force-dynamic';
/** @param {Pick<import('@pillar/core/meta').PageProps, 'searchParams'>} props */
export default async function Page({ searchParams }) {
  const user = await requireUser(db);
  const sp = await searchParams;
  return (
    <Pipeline
      datasets={plain(await listDatasets(user.id))}
      initial={plain(await listPipelines(user.id))}
      startDataset={Number(sp?.dataset) || null}
    />
  );
}
