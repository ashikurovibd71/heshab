import { NextResponse } from 'next/server';
import { neonDb, formatLocalDate, round2 } from '@/db/neonDb';
import { getCurrentUser, isValidDateStr, isValidMonthStr } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await getCurrentUser('GET /api/bazar');
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const monthParam = searchParams.get('month');
  const month = isValidMonthStr(monthParam) ? monthParam : null;

  const rows = await neonDb.listBazar(month);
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
  const user = await getCurrentUser('POST /api/bazar');
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const date = isValidDateStr(body.date) ? body.date : formatLocalDate(0);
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

    const created = await neonDb.createBazar({
      date,
      buyerId: body.buyerId || user.id,
      notes,
      totalAmount,
      items,
      actingUser: user
    });

    return NextResponse.json({ bazar: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'বাজারের হিসাব সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
