import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { sheetsDb, generateId } from '@/db/sheetsDb';
import { getCurrentUser, sanitizeUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  const state = await sheetsDb.readState();
  return NextResponse.json({ members: (state.Users || []).map(sanitizeUser) });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  if (user.role !== 'manager') {
    return NextResponse.json({ error: 'শুধুমাত্র হোস্টেল ম্যানেজার নতুন সদস্য যোগ করতে পারবেন।' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const room = String(body.room || '').trim() || '101';
    const role = body.role === 'manager' ? 'manager' : 'member';
    const password = String(body.password || '1234');

    if (!name || !username) {
      return NextResponse.json({ error: 'সদস্যের নাম ও ইউজারনেম দিন।' }, { status: 400 });
    }
    if (!/^[a-z0-9_.-]{3,24}$/.test(username)) {
      return NextResponse.json({ error: 'ইউজারনেম ৩-২৪ অক্ষরের ইংরেজি বর্ণ/সংখ্যা হতে হবে।' }, { status: 400 });
    }
    if (password.length < 4) {
      return NextResponse.json({ error: 'পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await sheetsDb.mutate((draft) => {
      if (draft.Users.some((u) => String(u.username || '').toLowerCase() === username)) {
        throw new Error('DUPLICATE_USERNAME');
      }
      const member = {
        id: generateId('usr'),
        name,
        username,
        phone,
        room,
        role,
        passwordHash,
        active: true,
        createdAt: new Date().toISOString()
      };
      draft.Users.push(member);
      return member;
    });
    return NextResponse.json({ member: sanitizeUser(created) }, { status: 201 });
  } catch (err) {
    if (err.message === 'DUPLICATE_USERNAME') {
      return NextResponse.json({ error: 'এই ইউজারনেমটি আগেই আছে।' }, { status: 409 });
    }
    return NextResponse.json({ error: 'সদস্য যোগ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
