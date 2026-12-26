import { requireUser } from '@pillar/core/auth';
import { db } from '@/lib/db';
import { listDatasets, listPipelines, plain } from '@/lib/data';
import Datasets from '@/components/Datasets';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  return (
    <Datasets
      initial={plain(await listDatasets(user.id))}
      pipelines={plain(await listPipelines(user.id))}
    />
  );
}
