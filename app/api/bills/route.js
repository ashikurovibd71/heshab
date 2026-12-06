import { NextResponse } from 'next/server';
import { neonDb, formatLocalDate, round2 } from '@/db/neonDb';
import { getCurrentUser, isValidDateStr, isValidMonthStr } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await getCurrentUser('GET /api/bills');
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get('month');
  const month = isValidMonthStr(monthParam) ? monthParam : null;
  const rows = await neonDb.listBills(month);
  return NextResponse.json({ bills: rows });
}

export async function POST(request) {
  const user = await getCurrentUser('POST /api/bills');
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const date = isValidDateStr(body.date) ? body.date : formatLocalDate(0);
    const category = String(body.category || 'অন্যান্য').trim();
    const title = String(body.title || '').trim();
    const amount = round2(body.amount);
    const splitAmong = String(body.splitAmong || 'all_active').trim() || 'all_active';

    if (!title || amount <= 0) {
      return NextResponse.json({ error: 'বিলের বিবরণ এবং সঠিক টাকার পরিমাণ দিন।' }, { status: 400 });
    }

    const created = await neonDb.createBill({
      date,
      category,
      title,
      amount,
      paidByMemberId: body.paidByMemberId || user.id,
      splitAmong,
      actingUser: user
    });

    return NextResponse.json({ bill: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'বিলের হিসাব সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
