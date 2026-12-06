import { NextResponse } from 'next/server';
import { neonDb, round2 } from '@/db/neonDb';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const items = await neonDb.listShoppingList();
  return NextResponse.json({ items });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const itemName = String(body.itemName || '').trim();
    const quantity = String(body.quantity || '1').trim();
    const unit = String(body.unit || 'কেজি').trim();
    const estimatedPrice = round2(body.estimatedPrice);
    const priority = body.priority === 'urgent' ? 'urgent' : 'normal';

    if (!itemName) {
      return NextResponse.json({ error: 'প্রয়োজনীয় জিনিসের নাম লিখুন।' }, { status: 400 });
    }
    const created = await neonDb.createShoppingItem({
      itemName,
      quantity,
      unit,
      estimatedPrice,
      priority,
      actingUser: user
    });
    return NextResponse.json({ item: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'ফর্দে যোগ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
