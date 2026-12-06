import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sheetsDb } from '@/db/sheetsDb';
import { sanitizeUser, createSessionToken, attachSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const rawId = String(body.username || '').trim();
    const loginKey = rawId.toLowerCase();
    const password = String(body.password || '');

    if (!loginKey || !password) {
      return NextResponse.json({ error: 'ইউজারনেম এবং পাসওয়ার্ড দিন।' }, { status: 400 });
    }

    const state = await sheetsDb.readState();
    const user = (state.Users || []).find((u) => {
      const uname = String(u.username || '').trim().toLowerCase();
      const phone = String(u.phone || '').trim();
      return uname === loginKey || (phone && phone === rawId);
    });

    if (!user) {
      return NextResponse.json({ error: 'ভুল ইউজারনেম অথবা পাসওয়ার্ড।' }, { status: 401 });
    }
    if (user.active === false) {
      return NextResponse.json(
        { error: 'এই অ্যাকাউন্টটি নিষ্ক্রিয় করা আছে। ম্যানেজারের সাথে যোগাযোগ করুন।' },
        { status: 403 }
      );
    }

    const ok = await bcrypt.compare(password, String(user.passwordHash || ''));
    if (!ok) {
      return NextResponse.json({ error: 'ভুল ইউজারনেম অথবা পাসওয়ার্ড।' }, { status: 401 });
    }

    sheetsDb.triggerBackgroundPullIfStale(5000);
    const token = createSessionToken(user);
    const res = NextResponse.json(
      { user: sanitizeUser(user), token },
      { headers: { 'Cache-Control': 'no-store' } }
    );
    return attachSessionCookie(res, user, token);
  } catch {
    return NextResponse.json({ error: 'লগইন করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
