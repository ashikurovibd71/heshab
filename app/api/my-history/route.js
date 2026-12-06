import { NextResponse } from 'next/server';
import { sheetsDb, computeMonthSummary, formatLocalDate, round2 } from '@/db/sheetsDb';
import { getCurrentUser, isValidMonthStr } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: 'অনুগ্রহ করে আগে লগইন করুন।' }, { status: 401 });

  const state = await sheetsDb.readState();
  const { searchParams } = new URL(request.url);
  const currentMonth = formatLocalDate(0).slice(0, 7);
  const monthParam = searchParams.get('month');
  const month = monthParam === 'all' ? 'all' : isValidMonthStr(monthParam) ? monthParam : currentMonth;
  const scope = searchParams.get('scope') === 'all' ? 'all' : 'mine';
  const typeFilter = searchParams.get('type') || 'all';

  // Collect all months present in the database
  const monthSet = new Set([currentMonth]);
  for (const col of ['Bazar', 'Deposits', 'Bills']) {
    for (const row of state[col] || []) {
      if (row.month) monthSet.add(row.month);
    }
  }
  const sortedMonths = Array.from(monthSet).sort().reverse();

  // Compute monthly breakdown for the logged-in user across all months
  const monthlyBreakdown = [];
  const allTime = {
    bazarShare: 0,
    billShare: 0,
    totalExpense: 0,
    cashDeposited: 0,
    selfPaidBazar: 0,
    selfPaidBills: 0,
    selfPaid: 0,
    totalPaid: 0,
    netBalance: 0
  };

  for (const m of sortedMonths) {
    const sum = computeMonthSummary(state, m);
    const mine = sum.members.find((mem) => mem.memberId === user.id) || {
      memberId: user.id,
      name: user.name,
      bazarShare: 0,
      billShare: 0,
      totalExpense: 0,
      cashDeposited: 0,
      selfPaidBazar: 0,
      selfPaidBills: 0,
      selfPaid: 0,
      totalPaid: 0,
      netBalance: 0,
      statusLabel: 'সমান (Settled)'
    };
    monthlyBreakdown.push({ month: m, ...mine });
    allTime.bazarShare = round2(allTime.bazarShare + mine.bazarShare);
    allTime.billShare = round2(allTime.billShare + mine.billShare);
    allTime.totalExpense = round2(allTime.totalExpense + mine.totalExpense);
    allTime.cashDeposited = round2(allTime.cashDeposited + mine.cashDeposited);
    allTime.selfPaidBazar = round2(allTime.selfPaidBazar + mine.selfPaidBazar);
    allTime.selfPaidBills = round2(allTime.selfPaidBills + mine.selfPaidBills);
    allTime.selfPaid = round2(allTime.selfPaid + mine.selfPaid);
    allTime.totalPaid = round2(allTime.totalPaid + mine.totalPaid);
    allTime.netBalance = round2(allTime.netBalance + mine.netBalance);
  }

  const activeMonth = month === 'all' ? currentMonth : month;
  const myMonthSummary =
    monthlyBreakdown.find((m) => m.month === activeMonth) || monthlyBreakdown[0];

  // Build unified transaction history
  const transactions = [];

  for (const b of state.Bazar || []) {
    const isMine = b.buyerId === user.id || b.addedById === user.id;
    if (scope === 'mine' && !isMine) continue;
    if (month !== 'all' && b.month !== month) continue;
    if (typeFilter !== 'all' && typeFilter !== 'bazar') continue;

    const myCredit = b.buyerId === user.id && b.paymentSource === 'personal_pocket' ? Number(b.totalAmount) || 0 : 0;
    transactions.push({
      id: b.id,
      date: b.date,
      month: b.month,
      type: 'bazar',
      typeLabel: b.paymentSource === 'personal_pocket' ? 'বাজার (নিজ পকেট)' : 'বাজার (ফান্ড)',
      title: `${b.buyerName} — বাজার`,
      detail: b.itemsSummary + (b.notes ? ` (${b.notes})` : ''),
      amount: Number(b.totalAmount) || 0,
      paymentSource: b.paymentSource,
      creditToMe: round2(myCredit),
      actorName: b.addedByName || b.buyerName,
      createdAt: b.createdAt || ''
    });
  }

  for (const d of state.Deposits || []) {
    const isMine = d.memberId === user.id || d.addedByName === user.name;
    if (scope === 'mine' && !isMine) continue;
    if (month !== 'all' && d.month !== month) continue;
    if (typeFilter !== 'all' && typeFilter !== 'deposit') continue;

    const myCredit = d.memberId === user.id ? Number(d.amount) || 0 : 0;
    transactions.push({
      id: d.id,
      date: d.date,
      month: d.month,
      type: 'deposit',
      typeLabel: `টাকা জমা (${d.method})`,
      title: `${d.memberName} — জমা`,
      detail: d.note || d.method,
      amount: Number(d.amount) || 0,
      paymentSource: 'deposit',
      creditToMe: round2(myCredit),
      actorName: d.addedByName || d.memberName,
      createdAt: d.createdAt || ''
    });
  }

  for (const bl of state.Bills || []) {
    const isMine = bl.paidByMemberId === user.id || bl.addedByName === user.name;
    if (scope === 'mine' && !isMine) continue;
    if (month !== 'all' && bl.month !== month) continue;
    if (typeFilter !== 'all' && typeFilter !== 'bill') continue;

    const myCredit = bl.paidByMemberId === user.id && bl.paymentSource === 'personal_pocket' ? Number(bl.amount) || 0 : 0;
    transactions.push({
      id: bl.id,
      date: bl.date,
      month: bl.month,
      type: 'bill',
      typeLabel: `${bl.category} (${bl.paymentSource === 'personal_pocket' ? 'নিজ পকেট' : 'ফান্ড'})`,
      title: bl.title,
      detail: `পরিশোধকারী: ${bl.paidByName}`,
      amount: Number(bl.amount) || 0,
      paymentSource: bl.paymentSource,
      creditToMe: round2(myCredit),
      actorName: bl.addedByName || bl.paidByName,
      createdAt: bl.createdAt || ''
    });
  }

  transactions.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  let activityLog = [...(state.Activity_Log || [])];
  if (scope === 'mine') {
    activityLog = activityLog.filter((a) => a.userId === user.id || a.userName === user.name);
  }
  if (month !== 'all') {
    activityLog = activityLog.filter((a) => a.month === month);
  }
  activityLog.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    user,
    month,
    scope,
    myMonthSummary,
    myAllTimeSummary: allTime,
    monthlyBreakdown,
    transactions,
    activityLog: activityLog.slice(0, 100)
  });
}
