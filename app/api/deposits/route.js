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
  let rows = [...(state.Deposits || [])];
  if (month) rows = rows.filter((d) => d.month === month);
  rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  return NextResponse.json({ deposits: rows });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const date = isValidDateStr(body.date) ? body.date : formatLocalDate(0);
    const month = date.slice(0, 7);
    const amount = round2(body.amount);
    const method = String(body.method || 'Cash').trim();
    const note = String(body.note || '').trim();

    if (amount <= 0) {
      return NextResponse.json({ error: 'জমার পরিমাণ ০ এর বেশি হতে হবে।' }, { status: 400 });
    }

    const created = await sheetsDb.mutate((draft) => {
      const memberId = body.memberId || user.id;
      const member = (draft.Users || []).find((u) => u.id === memberId) || user;
      const record = {
        id: generateId('dep'),
        date,
        month,
        memberId: member.id,
        memberName: member.name,
        amount,
        method,
        note,
        addedByName: user.name,
        createdAt: new Date().toISOString()
      };
      draft.Deposits.push(record);
      appendActivityLog(draft, {
        user,
        date,
        action: 'add',
        category: 'টাকা জমা',
        summary: `${member.name} (${method})${note ? ' — ' + note : ''}`,
        amount
      });
      return record;
    });
    return NextResponse.json({ deposit: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'টাকা জমা সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
