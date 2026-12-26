import { requireUser } from '@pillar/core/auth';
import { db } from '@/lib/db';
import { listStores, listProducts, plain } from '@/lib/data';
import Reference from '@/components/Reference';
export const dynamic = 'force-dynamic';
export default async function Page() {
  const user = await requireUser(db);
  return (
    <Reference
      stores={plain(await listStores(user.id))}
      products={plain(await listProducts(user.id))}
    />
  );
}
