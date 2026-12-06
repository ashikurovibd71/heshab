import { NextResponse } from 'next/server';
import { neonDb } from '@/db/neonDb';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    const updated = await neonDb.toggleShoppingItem(id, user);
    return NextResponse.json({ item: updated });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return NextResponse.json({ error: 'আইটেম পাওয়া যায়নি।' }, { status: 404 });
    return NextResponse.json({ error: 'আপডেট করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    await neonDb.deleteShoppingItem(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return NextResponse.json({ error: 'আইটেম পাওয়া যায়নি।' }, { status: 404 });
    return NextResponse.json({ error: 'মুছতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
