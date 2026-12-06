import { NextResponse } from 'next/server';
import { sheetsDb, computeMonthSummary, getSettingsObj, formatLocalDate, getBengaliDayName } from '@/db/sheetsDb';
import { getCurrentUser, isValidMonthStr } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const state = await sheetsDb.readState();
  const { searchParams } = new URL(request.url);
  const today = formatLocalDate(0);
  const currentMonth = today.slice(0, 7);
  const monthParam = searchParams.get('month');
  const month = isValidMonthStr(monthParam) ? monthParam : currentMonth;

  const summary = computeMonthSummary(state, month);

  const monthSet = new Set([currentMonth, month]);
  for (const col of ['Bazar', 'Deposits', 'Bills']) {
    for (const row of state[col] || []) {
      if (row.month) monthSet.add(row.month);
    }
  }
  const availableMonths = Array.from(monthSet).sort().reverse();

  const menuByDate = new Map((state.Menu || []).map((m) => [m.date, m]));
  const todayMenu = menuByDate.get(today) || {
    date: today,
    dayName: getBengaliDayName(today),
    breakfastMenu: 'এখনো নির্ধারিত হয়নি',
    lunchMenu: 'এখনো নির্ধারিত হয়নি',
    dinnerMenu: 'এখনো নির্ধারিত হয়নি',
    status: 'planned',
    notes: ''
  };

  const past7Days = [];
  for (let i = -6; i <= 0; i++) {
    const dt = formatLocalDate(i);
    past7Days.push(
      menuByDate.get(dt) || {
        date: dt,
        dayName: getBengaliDayName(dt),
        breakfastMenu: '—',
        lunchMenu: '—',
        dinnerMenu: '—',
        status: 'unrecorded',
        notes: ''
      }
    );
  }

  const recentBazar = [...(state.Bazar || [])]
    .filter((b) => b.month === month)
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  return NextResponse.json({
    today,
    month,
    availableMonths,
    summary,
    todayMenu,
    past7Days,
    recentBazar,
    settings: getSettingsObj(state),
    neededShoppingCount: (state.Shopping_List || []).filter((s) => s.status === 'needed').length,
    dbMeta: sheetsDb.getDbMeta()
  });
}
