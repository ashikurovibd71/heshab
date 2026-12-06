import { NextResponse } from 'next/server';
import { sheetsDb, getSettingsObj, appendActivityLog } from '@/db/sheetsDb';
import { getCurrentUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  const state = await sheetsDb.readState();
  return NextResponse.json({ settings: getSettingsObj(state) });
}

export async function PUT(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });
  if (user.role !== 'manager') {
    return NextResponse.json({ error: 'শুধুমাত্র ম্যানেজার হোস্টেল সেটিংস পরিবর্তন করতে পারবেন।' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const updated = await sheetsDb.mutate((draft) => {
      if (!Array.isArray(draft.Settings)) draft.Settings = [];
      const setVal = (key, val) => {
        const clean = String(val || '').trim();
        if (!clean) return;
        const idx = draft.Settings.findIndex((s) => s.key === key);
        if (idx >= 0) draft.Settings[idx].value = clean;
        else draft.Settings.push({ key, value: clean });
      };

      if (body.hostelName !== undefined) setVal('hostelName', body.hostelName);
      if (body.billCategories !== undefined) {
        const list = Array.isArray(body.billCategories)
          ? body.billCategories.join(', ')
          : String(body.billCategories);
        setVal('billCategories', list);
      }
      if (body.bazarUnits !== undefined) {
        const list = Array.isArray(body.bazarUnits)
          ? body.bazarUnits.join(', ')
          : String(body.bazarUnits);
        setVal('bazarUnits', list);
      }
      if (body.paymentMethods !== undefined) {
        const list = Array.isArray(body.paymentMethods)
          ? body.paymentMethods.join(', ')
          : String(body.paymentMethods);
        setVal('paymentMethods', list);
      }

      appendActivityLog(draft, {
        user,
        action: 'update',
        category: 'সেটিংস',
        summary: `হোস্টেল সেটিংস আপডেট (${getSettingsObj(draft).hostelName})`,
        amount: 0
      });

      return getSettingsObj(draft);
    });

    return NextResponse.json({ settings: updated });
  } catch {
    return NextResponse.json({ error: 'সেটিংস সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
