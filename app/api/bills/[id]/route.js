import { NextResponse } from 'next/server';
import { sheetsDb, appendActivityLog } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export async function DELETE(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    await sheetsDb.mutate((draft) => {
      const idx = draft.Bills.findIndex((b) => b.id === id);
      if (idx === -1) throw new Error('NOT_FOUND');
      const target = draft.Bills[idx];
      if (user.role !== 'manager' && target.addedByName !== user.name && target.paidByMemberId !== user.id) {
        throw new Error('FORBIDDEN');
      }
      draft.Bills.splice(idx, 1);
      appendActivityLog(draft, {
        user,
        date: target.date,
        action: 'delete',
        category: 'বিল',
        summary: `মুছে ফেলা হয়েছে: ${target.category} - ${target.title}`,
        amount: target.amount
      });
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return NextResponse.json({ error: 'বিল পাওয়া যায়নি।' }, { status: 404 });
    if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'মুছে ফেলার অনুমতি নেই।' }, { status: 403 });
    return NextResponse.json({ error: 'মুছতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
