import { NextResponse } from 'next/server';
import { sheetsDb, appendActivityLog } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export async function DELETE(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    await sheetsDb.mutate((draft) => {
      const idx = draft.Bazar.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error('NOT_FOUND');
      const target = draft.Bazar[idx];
      if (user.role !== 'manager' && target.addedById !== user.id && target.buyerId !== user.id) {
        throw new Error('FORBIDDEN');
      }
      draft.Bazar.splice(idx, 1);
      draft.Bazar_Items = draft.Bazar_Items.filter((it) => it.bazarId !== id);
      appendActivityLog(draft, {
        user,
        date: target.date,
        action: 'delete',
        category: 'বাজার',
        summary: `মুছে ফেলা হয়েছে: ${target.itemsSummary}`,
        amount: target.totalAmount
      });
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err.message === 'NOT_FOUND') {
      return NextResponse.json({ error: 'বাজারের তথ্য পাওয়া যায়নি।' }, { status: 404 });
    }
    if (err.message === 'FORBIDDEN') {
      return NextResponse.json({ error: 'এই এন্ট্রি মুছে ফেলার অনুমতি নেই।' }, { status: 403 });
    }
    return NextResponse.json({ error: 'মুছতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
