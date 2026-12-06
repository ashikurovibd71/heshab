import { NextResponse } from 'next/server';
import { sheetsDb, appendActivityLog } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export async function DELETE(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    await sheetsDb.mutate((draft) => {
      const idx = draft.Deposits.findIndex((d) => d.id === id);
      if (idx === -1) throw new Error('NOT_FOUND');
      const target = draft.Deposits[idx];
      if (user.role !== 'manager' && target.memberId !== user.id && target.addedByName !== user.name) {
        throw new Error('FORBIDDEN');
      }
      draft.Deposits.splice(idx, 1);
      appendActivityLog(draft, {
        user,
        date: target.date,
        action: 'delete',
        category: 'টাকা জমা',
        summary: `মুছে ফেলা হয়েছে: ${target.memberName} (${target.method})`,
        amount: target.amount
      });
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err.message === 'NOT_FOUND') return NextResponse.json({ error: 'তথ্য পাওয়া যায়নি।' }, { status: 404 });
    if (err.message === 'FORBIDDEN') return NextResponse.json({ error: 'মুছে ফেলার অনুমতি নেই।' }, { status: 403 });
    return NextResponse.json({ error: 'মুছতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
