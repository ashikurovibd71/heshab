import { NextResponse } from 'next/server';
import { sheetsDb, getSettingsObj } from '@/db/sheetsDb';
import { getCurrentUser, createSessionToken } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const state = await sheetsDb.readState();
  const user = await getCurrentUser();
  return NextResponse.json(
    {
      user,
      token: user ? createSessionToken(user) : undefined,
      hasUsers: (state.Users || []).length > 0,
      settings: getSettingsObj(state),
      dbMeta: sheetsDb.getDbMeta()
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
