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

  let rows = [...(state.Bazar || [])];
  if (month) rows = rows.filter((b) => b.month === month);
  rows.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  const formatted = rows.map((b) => {
    let items = [];
    try {
      items = JSON.parse(b.itemsJson || '[]');
    } catch {
      items = [];
    }
    return { ...b, items };
  });
  return NextResponse.json({ bazar: formatted });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const date = isValidDateStr(body.date) ? body.date : formatLocalDate(0);
    const month = date.slice(0, 7);
    const paymentSource = body.paymentSource === 'personal_pocket' ? 'personal_pocket' : 'hostel_fund';
    const notes = String(body.notes || '').trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const items = rawItems
      .map((it) => ({
        name: String(it.name || '').trim(),
        quantity: String(it.quantity || '').trim() || '1',
        unit: String(it.unit || '').trim() || 'পিস',
        price: round2(it.price)
      }))
      .filter((it) => it.name.length > 0);

    const explicitTotal = round2(body.totalAmount);
    const itemsSum = round2(items.reduce((s, it) => s + (Number(it.price) || 0), 0));
    const totalAmount = itemsSum > 0 ? itemsSum : explicitTotal;

    if (items.length === 0 && totalAmount <= 0) {
      return NextResponse.json({ error: 'কমপক্ষে একটি বাজারের আইটেম ও টাকার পরিমাণ দিন।' }, { status: 400 });
    }
    if (totalAmount <= 0) {
      return NextResponse.json({ error: 'মোট বাজারের টাকা ০ এর বেশি হতে হবে।' }, { status: 400 });
    }

    const created = await sheetsDb.mutate((draft) => {
      const buyerId = body.buyerId || user.id;
      const buyer = (draft.Users || []).find((u) => u.id === buyerId) || user;
      const bazarId = generateId('baz');
      const itemsSummary = items.length > 0
        ? items.map((it) => `${it.name} (${it.quantity} ${it.unit})`).join(', ')
        : (notes || 'সাধারণ বাজার');

      const record = {
        id: bazarId,
        date,
        month,
        buyerId: buyer.id,
        buyerName: buyer.name,
        itemsSummary,
        itemsJson: JSON.stringify(items),
        totalAmount,
        paymentSource,
        addedById: user.id,
        addedByName: user.name,
        notes,
        createdAt: new Date().toISOString()
      };
      draft.Bazar.push(record);

      items.forEach((it, idx) => {
        draft.Bazar_Items.push({
          id: `${bazarId}_it_${idx + 1}`,
          bazarId,
          date,
          month,
          buyerName: buyer.name,
          itemName: it.name,
          quantity: it.quantity,
          unit: it.unit,
          price: it.price
        });
      });

      appendActivityLog(draft, {
        user,
        date,
        action: 'add',
        category: 'বাজার',
        summary: `${buyer.name}: ${itemsSummary}`,
        amount: totalAmount
      });

      return { ...record, items };
    });

    return NextResponse.json({ bazar: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'বাজারের হিসাব সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
