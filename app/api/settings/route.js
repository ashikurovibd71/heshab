import { NextResponse } from 'next/server';
import { neonDb } from '@/db/neonDb';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  const settings = await neonDb.getSettings();
  return NextResponse.json({ settings });
}

export async function PUT(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  if (user.role !== 'manager') {
    return NextResponse.json({ error: 'শুধুমাত্র ম্যানেজার হোস্টেল সেটিংস পরিবর্তন করতে পারবেন।' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const updated = await neonDb.updateSettings(body, user);
    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json({ error: 'সেটিংস সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
