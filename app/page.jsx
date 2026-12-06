import { sheetsDb, getSettingsObj } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';
import HostelKhataApp from '@/components/HostelKhataApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const state = await sheetsDb.readState();
  const initialUser = await getCurrentUser();
  const initialDbMeta = sheetsDb.getDbMeta();
  const initialHasUsers = (state.Users || []).length > 0;
  const initialSettings = getSettingsObj(state);

  return (
    <HostelKhataApp
      initialUser={initialUser}
      initialDbMeta={initialDbMeta}
      initialHasUsers={initialHasUsers}
      initialSettings={initialSettings}
    />
  );
}
