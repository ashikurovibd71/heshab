import { NextResponse } from 'next/server';
import { sheetsDb, getSettingsObj } from '@/db/sheetsDb';
import { getCurrentUser, createSessionToken, attachSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const state = await sheetsDb.readState();
  const user = await getCurrentUser();
  const token = user ? createSessionToken(user) : undefined;
  const res = NextResponse.json(
    {
      user,
      token,
      hasUsers: (state.Users || []).length > 0,
      settings: getSettingsObj(state),
      dbMeta: sheetsDb.getDbMeta()
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  return user ? attachSessionCookie(res, user, token) : res;
}
