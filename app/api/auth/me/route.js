import { NextResponse } from 'next/server';
import { sheetsDb, getSettingsObj } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const state = await sheetsDb.readState();
  const user = await getCurrentUser();
  return NextResponse.json(
    {
      user,
      hasUsers: (state.Users || []).length > 0,
      settings: getSettingsObj(state),
      dbMeta: sheetsDb.getDbMeta()
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
