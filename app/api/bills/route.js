import { NextResponse } from 'next/server';
import { sheetsDb, appendActivityLog, generateId, formatLocalDate, round2 } from '@/db/sheetsDb';
import { getCurrentUser, isValidDateStr, isValidMonthStr } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const state = await sheetsDb.readState();
  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get('month');
  const month = isValidMonthStr(monthParam) ? monthParam : null;
  let rows = [...(state.Bills || [])];
  if (month) rows = rows.filter((b) => b.month === month);
  rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ bills: rows });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const date = isValidDateStr(body.date) ? body.date : formatLocalDate(0);
    const month = date.slice(0, 7);
    const category = String(body.category || 'অন্যান্য').trim();
    const title = String(body.title || '').trim();
    const amount = round2(body.amount);
    const paymentSource = body.paymentSource === 'personal_pocket' ? 'personal_pocket' : 'hostel_fund';
    const splitAmong = String(body.splitAmong || 'all_active').trim() || 'all_active';

    if (!title || amount <= 0) {
      return NextResponse.json({ error: 'বিলের বিবরণ এবং সঠিক টাকার পরিমাণ দিন।' }, { status: 400 });
    }

    const created = await sheetsDb.mutate((draft) => {
      const paidByMemberId = body.paidByMemberId || user.id;
      const payer = (draft.Users || []).find((u) => u.id === paidByMemberId) || user;
      const record = {
        id: generateId('bill'),
        date,
        month,
        category,
        title,
        amount,
        paidByMemberId: payer.id,
        paidByName: payer.name,
        paymentSource,
        splitAmong,
        addedByName: user.name,
        createdAt: new Date().toISOString()
      };
      draft.Bills.push(record);
      appendActivityLog(draft, {
        user,
        date,
        action: 'add',
        category: 'বিল',
        summary: `${category}: ${title} (${payer.name})`,
        amount
      });
      return record;
    });
    return NextResponse.json({ bill: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'বিলের হিসাব সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
