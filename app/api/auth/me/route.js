import { NextResponse } from 'next/server';
import { neonDb } from '@/db/neonDb';
import { getCurrentUser, createSessionToken, attachSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const [{ hasUsers, settings }, user] = await Promise.all([
    neonDb.getBootstrap(),
    getCurrentUser()
  ]);
  const token = user ? createSessionToken(user) : undefined;
  const res = NextResponse.json(
    {
      user,
      token,
      hasUsers,
      settings
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
  return user ? attachSessionCookie(res, user, token) : res;
}
