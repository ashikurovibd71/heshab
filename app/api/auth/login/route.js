import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sheetsDb } from '@/db/sheetsDb';
import { sanitizeUser, setSessionCookie } from '@/lib/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json({ error: 'ইউজারনেম এবং পাসওয়ার্ড দিন।' }, { status: 400 });
    }

    const state = await sheetsDb.readState();
    const user = (state.Users || []).find(
      (u) => String(u.username || '').trim().toLowerCase() === username
    );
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

    await setSessionCookie(user);
    return NextResponse.json({ user: sanitizeUser(user) });
  } catch {
    return NextResponse.json({ error: 'লগইন করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
