import { NextResponse } from 'next/server';
import { neonDb } from '@/db/neonDb';
import { getCurrentUser } from '@/lib/auth';

export async function DELETE(request, context) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const { id } = await context.params;
  try {
    await neonDb.deleteBazar(id, user);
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
