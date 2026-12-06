import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sheetsDb, generateId } from '@/db/sheetsDb';
import { sanitizeUser, createSessionToken, attachSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const room = String(body.room || '').trim();
    const password = String(body.password || '');

    if (!name || !username || !password) {
      return NextResponse.json({ error: 'নাম, ইউজারনেম এবং পাসওয়ার্ড আবশ্যক।' }, { status: 400 });
    }
    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      return NextResponse.json(
        { error: 'ইউজারনেমে ৩-২৪ অক্ষরের ইংরেজি বর্ণ/সংখ্যা বা আন্ডারস্কোর ব্যবহার করুন।' },
        { status: 400 }
      );
    }
    if (password.length < 4) {
      return NextResponse.json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await sheetsDb.mutate((draft) => {
      const exists = (draft.Users || []).some(
        (u) => String(u.username || '').trim().toLowerCase() === username
      );
      if (exists) throw new Error('DUPLICATE_USERNAME');
      const isFirst = (draft.Users || []).length === 0;
      const newUser = {
        id: generateId('usr'),
        name,
        username,
        phone,
        room: room || '101',
        role: isFirst ? 'manager' : 'member',
        passwordHash,
        active: true,
        createdAt: new Date().toISOString()
      };
      draft.Users.push(newUser);
      return newUser;
    });

    const token = createSessionToken(created);
    const res = NextResponse.json(
      { user: sanitizeUser(created), token },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
    return attachSessionCookie(res, created, token);
  } catch (err) {
    if (err.message === 'DUPLICATE_USERNAME') {
      return NextResponse.json({ error: 'এই ইউজারনেমটি আগেই নেওয়া হয়েছে।' }, { status: 409 });
    }
    return NextResponse.json({ error: 'রেজিস্ট্রেশন করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
