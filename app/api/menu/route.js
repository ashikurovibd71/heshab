import { NextResponse } from 'next/server';
import { sheetsDb, appendActivityLog, formatLocalDate, getBengaliDayName } from '@/db/sheetsDb';
import { getCurrentUser, isValidDateStr } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const state = await sheetsDb.readState();
  const today = formatLocalDate(0);
  const menuByDate = new Map((state.Menu || []).map((m) => [m.date, m]));

  const makeRow = (offset) => {
    const dt = formatLocalDate(offset);
    return (
      menuByDate.get(dt) || {
        id: `menu_${dt}`,
        date: dt,
        dayName: getBengaliDayName(dt),
        breakfastMenu: '',
        lunchMenu: '',
        dinnerMenu: '',
        status: offset <= 0 ? 'unrecorded' : 'planned',
        notes: '',
        updatedByName: ''
      }
    );
  };

  const past7Days = [];
  for (let i = -7; i <= -1; i++) past7Days.push(makeRow(i));
  past7Days.reverse();

  const todayMenu = makeRow(0);

  const next7Days = [];
  for (let i = 1; i <= 7; i++) next7Days.push(makeRow(i));

  const allMenus = [...(state.Menu || [])].sort((a, b) => b.date.localeCompare(a.date));

  return NextResponse.json({ today, todayMenu, past7Days, next7Days, allMenus });
}

export async function POST(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  try {
    const body = await request.json();
    const date = isValidDateStr(body.date) ? body.date : formatLocalDate(0);
    const breakfastMenu = String(body.breakfastMenu || '').trim();
    const lunchMenu = String(body.lunchMenu || '').trim();
    const dinnerMenu = String(body.dinnerMenu || '').trim();
    const status = body.status === 'served' ? 'served' : 'planned';
    const notes = String(body.notes || '').trim();

    if (!breakfastMenu && !lunchMenu && !dinnerMenu) {
      return NextResponse.json({ error: 'কমপক্ষে এক বেলার খাবারের নাম লিখুন।' }, { status: 400 });
    }

    const saved = await sheetsDb.mutate((draft) => {
      const idx = draft.Menu.findIndex((m) => m.date === date);
      const record = {
        id: idx >= 0 ? draft.Menu[idx].id : `menu_${date}`,
        date,
        dayName: getBengaliDayName(date),
        breakfastMenu,
        lunchMenu,
        dinnerMenu,
        status,
        notes,
        updatedByName: user.name,
        updatedAt: new Date().toISOString()
      };
      if (idx >= 0) draft.Menu[idx] = record;
      else draft.Menu.push(record);
      appendActivityLog(draft, {
        user,
        date,
        action: idx >= 0 ? 'update' : 'add',
        category: 'মেনু',
        summary: `সকাল: ${breakfastMenu || '—'} | দুপুর: ${lunchMenu || '—'} | রাত: ${dinnerMenu || '—'}`,
        amount: 0
      });
      return record;
    });

    return NextResponse.json({ menu: saved });
  } catch {
    return NextResponse.json({ error: 'মেনু সেভ করতে সমস্যা হয়েছে।' }, { status: 500 });
  }
}
