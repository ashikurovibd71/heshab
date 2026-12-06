import { neonDb } from '@/db/neonDb';
import { getCurrentUser } from '@/lib/auth';
import HostelKhataApp from '@/components/HostelKhataApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [{ hasUsers, settings }, initialUser] = await Promise.all([
    neonDb.getBootstrap(),
    getCurrentUser()
  ]);

  return (
    <HostelKhataApp
      initialUser={initialUser}
      initialHasUsers={hasUsers}
      initialSettings={settings}
    />
  );
}
