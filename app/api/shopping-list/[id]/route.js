import { NextResponse } from 'next/server';
import { sheetsDb } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export async function PATCH(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    const updated = await sheetsDb.mutate((draft) => {
      const idx = draft.Shopping_List.findIndex((s) => s.id === id);
      if (idx === -1) throw new Error('NOT_FOUND');
      const item = draft.Shopping_List[idx];
      item.status = item.status === 'needed' ? 'bought' : 'needed';
      item.boughtByName = item.status === 'bought' ? user.name : '';
      return item;
    });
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
    await sheetsDb.mutate((draft) => {
      const idx = draft.Shopping_List.findIndex((s) => s.id === id);
      if (idx === -1) throw new Error('NOT_FOUND');
      draft.Shopping_List.splice(idx, 1);
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return NextResponse.json({ error: 'আইটেম পাওয়া যায়নি।' }, { status: 404 });
    return NextResponse.json({ error: 'মুছতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
