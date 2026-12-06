'use client';

import { useState, useEffect } from 'react';
import { apiFetch } from '@/lib/apiClient';

function fmtTk(val) {
  const num = Number(val) || 0;
  return `৳${num.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function DashboardTab({ dashboard, currentUser, onGotoTab, onOpenMemberModal }) {
  if (!dashboard) return <p className="hint">লোড হচ্ছে...</p>;
  const { summary, recentBazar } = dashboard;
  const myRow = summary.members.find((m) => m.memberId === currentUser?.id);
  const settlements = summary.settlements || [];

  return (
    <div>
      {myRow && (
        <article className="card highlight-card">
          <div className="card-header">
            <div>
              <h2>আপনার নিজের হিসাব — {currentUser.name}</h2>
              <p className="card-sub">রুম: {myRow.room} | মাস: {dashboard.month}</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onGotoTab('my-history')}>
              আমার সম্পূর্ণ হিস্ট্রি দেখুন →
            </button>
          </div>
          <div className="today-menu-grid">
            <div className="meal-slot-box">
              <div className="meal-slot-label">আমি মোট খরচ করেছি</div>
              <div className="meal-slot-text">{fmtTk(myRow.totalPaid)}</div>
              <div className="hint">বাজার {fmtTk(myRow.selfPaidBazar)} + বিল {fmtTk(myRow.selfPaidBills)}</div>
            </div>
            <div className="meal-slot-box">
              <div className="meal-slot-label">আমার সমান ভাগ</div>
              <div className="meal-slot-text">{fmtTk(myRow.totalExpense)}</div>
              <div className="hint">মোট খরচ {summary.activeMemberCount} ভাগে ভাগ</div>
            </div>
            <div className="meal-slot-box">
              <div className="meal-slot-label">আমার নিট হিসাব</div>
              <div className="meal-slot-text">
                {myRow.netBalance > 0.01 ? (
                  <span className="badge badge-green">আপনি পাবেন {fmtTk(myRow.netBalance)}</span>
                ) : myRow.netBalance < -0.01 ? (
                  <span className="badge badge-red">আপনাকে দিতে হবে {fmtTk(Math.abs(myRow.netBalance))}</span>
                ) : (
                  <span className="badge badge-gray">সমান ৳0</span>
                )}
              </div>
            </div>
          </div>
        </article>
      )}

      {/* KPI Cards */}
      <div className="kpi-grid">
        <div className="kpi-card kpi-primary">
          <div className="kpi-label">মোট সম্মিলিত খরচ</div>
          <div className="kpi-value">{fmtTk(summary.totalExpense)}</div>
          <div className="kpi-sub">বাজার {fmtTk(summary.totalBazar)} + বিল {fmtTk(summary.totalBills)}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">জনপ্রতি সমান ভাগ</div>
          <div className="kpi-value">{fmtTk(summary.perPersonExpense)}</div>
          <div className="kpi-sub">সক্রিয় সদস্য: {summary.activeMemberCount} জন</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">মোট বাজার খরচ</div>
          <div className="kpi-value">{fmtTk(summary.totalBazar)}</div>
          <div className="kpi-sub">জনপ্রতি {fmtTk(summary.perPersonBazar)}</div>
        </div>
        <div className="kpi-card kpi-amber">
          <div className="kpi-label">অন্যান্য শেয়ার্ড বিল</div>
          <div className="kpi-value">{fmtTk(summary.totalBills)}</div>
          <div className="kpi-sub">ভাড়া, গ্যাস, বিদ্যুৎ, ওয়াইফাই ইত্যাদি</div>
        </div>
      </div>

      {/* Direct Settlement Card */}
      <article className="card">
        <div className="card-header">
          <div>
            <h2>কে কাকে কত দিবে (সমন্বিত হিসাব)</h2>
            <p className="card-sub">সবাই মিলে যত খরচ করেছে তা ভাগ করে আগের পাওনা-দেনা কাটাকাটির পর চূড়ান্ত হিসাব</p>
          </div>
        </div>
        {settlements.length === 0 ? (
          <p className="hint">সবার হিসাব সমান ৳0 — কারো কোনো টাকা লেনদেন বাকি নেই।</p>
        ) : (
          <div className="recent-list">
            {settlements.map((tr, idx) => (
              <div className="recent-item" key={`${tr.fromId}_${tr.toId}_${idx}`}>
                <div>
                  <strong>{tr.fromName}</strong> → <strong>{tr.toName}</strong>-কে দিবে
                </div>
                <div>
                  <span className="badge badge-red">{fmtTk(tr.amount)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>

      {/* Per-member Settlement Table */}
      <article className="card">
        <div className="card-header">
          <div>
            <h2 id="settlement-table-title">সদস্যদের মাসিক হিসাব-নিকাশ</h2>
            <p className="card-sub">নিজের খরচ − সমান ভাগ = নিট হিসাব (বেশি খরচ করলে পাবেন, কম করলে দিবেন)</p>
          </div>
          {currentUser?.role === 'manager' && (
            <button type="button" className="btn btn-outline btn-sm" onClick={onOpenMemberModal}>
              + নতুন সদস্য
            </button>
          )}
        </div>
        <div tabIndex={0} role="region" aria-labelledby="settlement-table-title" className="table-wrapper">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>সদস্য</th>
                <th>রুম</th>
                <th>নিজে খরচ করেছে</th>
                <th>সমান ভাগ</th>
                <th>নিট হিসাব</th>
              </tr>
            </thead>
            <tbody>
              {summary.members.length === 0 ? (
                <tr><td colSpan={5}>কোনো সদস্যের তথ্য নেই।</td></tr>
              ) : (
                summary.members.map((m) => (
                  <tr key={m.memberId}>
                    <th>{m.name}</th>
                    <td data-label="রুম">{m.room}</td>
                    <td data-label="নিজে খরচ করেছে">{fmtTk(m.totalPaid)}</td>
                    <td data-label="সমান ভাগ">{fmtTk(m.totalExpense)}</td>
                    <td data-label="নিট হিসাব">
                      {m.netBalance > 0.01 ? (
                        <span className="badge badge-green">পাবে {fmtTk(m.netBalance)}</span>
                      ) : m.netBalance < -0.01 ? (
                        <span className="badge badge-red">দিবে {fmtTk(Math.abs(m.netBalance))}</span>
                      ) : (
                        <span className="badge badge-gray">সমান ৳0</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </article>

      {/* Recent Bazar */}
      <article className="card">
        <div className="card-header">
          <div>
            <h2>সাম্প্রতিক খরচ ও বাজার</h2>
            <p className="card-sub">শেষ ৫টি খরচের তালিকা</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => onGotoTab('bazar')}>
            সব খরচ ও ফর্দ দেখুন →
          </button>
        </div>
        <div className="recent-list">
          {recentBazar.length === 0 ? (
            <p className="hint">এই মাসে এখনো কোনো খরচ এন্ট্রি হয়নি।</p>
          ) : (
            recentBazar.map((b) => (
              <div className="recent-item" key={b.id}>
                <div>
                  <strong>{b.date} — {b.buyerName}</strong>
                  <div className="hint">{b.itemsSummary}</div>
                </div>
                <div>
                  <strong>{fmtTk(b.totalAmount)}</strong>
                </div>
              </div>
            ))
          )}
        </div>
      </article>
    </div>
  );
}

export function MyHistoryTab({ selectedMonth, refreshKey, onOpenBazarModal, onOpenBillModal, onOpenPasswordModal }) {
  const [scope, setScope] = useState('mine');
  const [monthFilter, setMonthFilter] = useState(selectedMonth);
  const [typeFilter, setTypeFilter] = useState('all');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMonthFilter(selectedMonth);
  }, [selectedMonth]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiFetch(
          `/api/my-history?month=${encodeURIComponent(monthFilter)}&scope=${encodeURIComponent(scope)}&type=${encodeURIComponent(typeFilter)}`
        );
        if (res.ok && active) {
          setData(await res.json());
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [monthFilter, scope, typeFilter, refreshKey]);

  if (loading && !data) return <p className="hint">হিস্ট্রি লোড হচ্ছে...</p>;
  if (!data) return <p className="hint">হিস্ট্রি পাওয়া যায়নি।</p>;

  const { user, myMonthSummary, myAllTimeSummary, monthlyBreakdown, transactions, activityLog } = data;

  return (
    <div>
      <article className="card highlight-card">
        <div className="card-header">
          <div>
            <h2>{user.name} — ব্যক্তিগত হিসাব ও হিস্ট্রি</h2>
            <p className="card-sub">আপনার করা খরচ, সমান ভাগ এবং মাসভিত্তিক ব্যালেন্স</p>
          </div>
          <div className="btn-group">
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenBazarModal}>+ খরচ যোগ</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onOpenBillModal}>🧾 বিল যোগ</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onOpenPasswordModal}>🔑 পাসওয়ার্ড</button>
          </div>
        </div>

        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">চলতি মাসে আমার সমান ভাগ</div>
            <div className="kpi-value">{fmtTk(myMonthSummary?.totalExpense)}</div>
            <div className="hint">বাজার {fmtTk(myMonthSummary?.bazarShare)} + বিল {fmtTk(myMonthSummary?.billShare)}</div>
          </div>
          <div className="kpi-card kpi-emerald">
            <div className="kpi-label">চলতি মাসে আমি খরচ করেছি</div>
            <div className="kpi-value">{fmtTk(myMonthSummary?.totalPaid)}</div>
            <div className="hint">বাজার {fmtTk(myMonthSummary?.selfPaidBazar)} + বিল {fmtTk(myMonthSummary?.selfPaidBills)}</div>
          </div>
          <div className={`kpi-card ${(myMonthSummary?.netBalance || 0) >= 0 ? 'kpi-emerald' : 'kpi-red'}`}>
            <div className="kpi-label">চলতি মাসের নিট হিসাব</div>
            <div className="kpi-value">
              {(myMonthSummary?.netBalance || 0) >= 0
                ? `পাবে ${fmtTk(myMonthSummary?.netBalance)}`
                : `দিবে ${fmtTk(Math.abs(myMonthSummary?.netBalance || 0))}`}
            </div>
            <div className="kpi-sub">{myMonthSummary?.month}</div>
          </div>
          <div className={`kpi-card ${myAllTimeSummary.netBalance >= 0 ? 'kpi-primary' : 'kpi-red'}`}>
            <div className="kpi-label">সর্বমোট (সব মাস মিলে)</div>
            <div className="kpi-value">
              {myAllTimeSummary.netBalance >= 0
                ? `পাবে ${fmtTk(myAllTimeSummary.netBalance)}`
                : `দিবে ${fmtTk(Math.abs(myAllTimeSummary.netBalance))}`}
            </div>
            <div className="kpi-sub">মোট প্রদান: {fmtTk(myAllTimeSummary.totalPaid)} | মোট খরচ: {fmtTk(myAllTimeSummary.totalExpense)}</div>
          </div>
        </div>
      </article>

      {/* Transactions History */}
      <article className="card">
        <div className="card-header">
          <div>
            <h2 id="my-tx-title">লেনদেন ও হিসাবের হিস্ট্রি</h2>
            <p className="card-sub">তারিখ অনুযায়ী সব বাজার, জমা ও বিলের বিস্তারিত তালিকা</p>
          </div>
          <div className="btn-group">
            <select
              aria-label="হিস্ট্রির পরিসর"
              className="select-compact"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="mine">শুধু আমার হিসাব</option>
              <option value="all">পুরো হোস্টেলের হিস্ট্রি</option>
            </select>
            <select
              aria-label="মাস ফিল্টার"
              className="select-compact"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value={selectedMonth}>এই মাস ({selectedMonth})</option>
              <option value="all">সকল মাস</option>
            </select>
            <select
              aria-label="ধরন ফিল্টার"
              className="select-compact"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="all">সব ধরন</option>
              <option value="bazar">বাজার ও খরচ</option>
              <option value="bill">অন্যান্য বিল</option>
            </select>
          </div>
        </div>

        <div tabIndex={0} role="region" aria-labelledby="my-tx-title" className="table-wrapper">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>তারিখ</th>
                <th>ধরন</th>
                <th>বিবরণ</th>
                <th>মোট টাকা</th>
                <th>আমার ক্রেডিট</th>
                <th>এন্ট্রি করেছেন</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr><td colSpan={6}>এই ফিল্টারে কোনো হিস্ট্রি পাওয়া যায়নি।</td></tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={`${tx.type}_${tx.id}`}>
                    <th>{tx.date}</th>
                    <td data-label="ধরন">
                      <span className={`badge ${tx.type === 'deposit' ? 'badge-green' : tx.type === 'bazar' ? 'badge-amber' : 'badge-gray'}`}>
                        {tx.typeLabel}
                      </span>
                    </td>
                    <td data-label="বিবরণ">
                      <strong>{tx.title}</strong>
                      <div className="hint">{tx.detail}</div>
                    </td>
                    <td data-label="মোট টাকা"><strong>{fmtTk(tx.amount)}</strong></td>
                    <td data-label="আমার ক্রেডিট">
                      {tx.creditToMe > 0 ? (
                        <span className="badge badge-green">+{fmtTk(tx.creditToMe)}</span>
                      ) : (
                        <span className="hint">—</span>
                      )}
                    </td>
                    <td data-label="এন্ট্রি করেছেন">{tx.actorName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </article>

      {/* Monthly Breakdown + Activity Log */}
      <div className="dashboard-two-col">
        <article className="card">
          <div className="card-header">
            <div>
              <h2 id="my-monthly-title">মাসভিত্তিক আমার হিসাব</h2>
              <p className="card-sub">প্রতি মাসে আপনার খরচ, জমা এবং ব্যালেন্স</p>
            </div>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="my-monthly-title" className="table-wrapper">
            <table className="responsive-table">
              <thead>
                <tr>
                  <th>মাস</th>
                  <th>সমান ভাগ</th>
                  <th>আমি দিয়েছি</th>
                  <th>নিট ব্যালেন্স</th>
                </tr>
              </thead>
              <tbody>
                {monthlyBreakdown.map((m) => (
                  <tr key={m.month}>
                    <th>{m.month}</th>
                    <td data-label="মোট খরচ">{fmtTk(m.totalExpense)}</td>
                    <td data-label="জমা + নিজ খরচ">{fmtTk(m.totalPaid)}</td>
                    <td data-label="নিট ব্যালেন্স">
                      {m.netBalance > 0.01 ? (
                        <span className="badge badge-green">পাবে {fmtTk(m.netBalance)}</span>
                      ) : m.netBalance < -0.01 ? (
                        <span className="badge badge-red">দিবে {fmtTk(Math.abs(m.netBalance))}</span>
                      ) : (
                        <span className="badge badge-gray">সমান ৳0</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>

        <article className="card">
          <div className="card-header">
            <div>
              <h2 id="my-activity-title">অ্যাক্টিভিটি লগ (History)</h2>
              <p className="card-sub">কে কখন কী যোগ বা পরিবর্তন করেছেন</p>
            </div>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="my-activity-title" className="table-wrapper">
            <table className="responsive-table">
              <thead>
                <tr>
                  <th>তারিখ</th>
                  <th>সদস্য ও ধরন</th>
                  <th>বিস্তারিত</th>
                  <th>টাকা</th>
                </tr>
              </thead>
              <tbody>
                {activityLog.length === 0 ? (
                  <tr><td colSpan={4}>কোনো অ্যাক্টিভিটি লগ নেই।</td></tr>
                ) : (
                  activityLog.map((act) => (
                    <tr key={act.id}>
                      <th>{act.date}</th>
                      <td data-label="সদস্য ও ধরন">
                        <strong>{act.userName}</strong>{' '}
                        <span className="badge badge-gray">{act.category} ({act.action})</span>
                      </td>
                      <td data-label="বিস্তারিত">{act.summary}</td>
                      <td data-label="টাকা">{act.amount > 0 ? fmtTk(act.amount) : '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    </div>
  );
}

export function BazarTab({
  bazarList,
  bills = [],
  shoppingList,
  currentUser,
  settings,
  onOpenBazarModal,
  onOpenBillModal,
  onDeleteBazar,
  onDeleteBill,
  onRefresh,
  showToast
}) {
  const units = settings?.bazarUnits?.length ? settings.bazarUnits : ['কেজি', 'গ্রাম', 'লিটার', 'ডজন', 'পিস', 'প্যাকেট'];
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState(units[0]);
  const [priority, setPriority] = useState('normal');
  const [adding, setAdding] = useState(false);

  async function handleAddShopping(e) {
    e.preventDefault();
    if (!itemName.trim()) {
      showToast('প্রয়োজনীয় জিনিসের নাম লিখুন।', 'error');
      return;
    }
    setAdding(true);
    try {
      const res = await apiFetch('/api/shopping-list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemName: itemName.trim(), quantity, unit, priority })
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || 'যোগ করা যায়নি।', 'error');
        return;
      }
      setItemName('');
      setQuantity('1');
      showToast('ফর্দে যোগ হয়েছে!', 'success');
      onRefresh();
    } catch {
      showToast('ফর্দে যোগ করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setAdding(false);
    }
  }

  async function toggleShoppingItem(id) {
    try {
      const res = await apiFetch(`/api/shopping-list/${id}`, { method: 'PATCH' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'আপডেট করা যায়নি।', 'error');
        return;
      }
      onRefresh();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    }
  }

  async function deleteShoppingItem(id) {
    try {
      const res = await apiFetch(`/api/shopping-list/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        showToast(d.error || 'মুছে ফেলা যায়নি।', 'error');
        return;
      }
      onRefresh();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    }
  }

  return (
    <div>
      <div className="dashboard-two-col">
        <article className="card">
          <div className="card-header">
            <div>
              <h2 id="bazar-table-title">খরচ ও বাজার খাতা</h2>
              <p className="card-sub">কে কত খরচ করলো — সবার মাঝে সমান ভাগ হয়ে হিসাব হবে</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenBazarModal}>
              + খরচ লিখুন
            </button>
          </div>
          <div tabIndex={0} role="region" aria-labelledby="bazar-table-title" className="table-wrapper">
            <table className="responsive-table">
              <thead>
                <tr>
                  <th>তারিখ</th>
                  <th>কে দিয়েছে</th>
                  <th>বিবরণ</th>
                  <th>মোট টাকা</th>
                  <th>অ্যাকশন</th>
                </tr>
              </thead>
              <tbody>
                {bazarList.length === 0 ? (
                  <tr><td colSpan={5}>এই মাসে কোনো খরচ এন্ট্রি নেই।</td></tr>
                ) : (
                  bazarList.map((b) => {
                    const canDel =
                      currentUser.role === 'manager' ||
                      b.addedById === currentUser.id ||
                      b.buyerId === currentUser.id;
                    return (
                      <tr key={b.id}>
                        <th>{b.date}</th>
                        <td data-label="কে দিয়েছে">{b.buyerName}</td>
                        <td data-label="বিবরণ">
                          {b.items && b.items.length > 0 ? (
                            <div>
                              {b.items.map((it, idx) => (
                                <div key={idx}>
                                  • {it.name} ({it.quantity} {it.unit}) {it.price > 0 ? `— ${fmtTk(it.price)}` : ''}
                                </div>
                              ))}
                            </div>
                          ) : (
                            b.itemsSummary
                          )}
                          {b.notes && <div className="hint">নোট: {b.notes}</div>}
                        </td>
                        <td data-label="মোট টাকা"><strong>{fmtTk(b.totalAmount)}</strong></td>
                        <td data-label="অ্যাকশন">
                          {canDel && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onDeleteBazar(b.id)}
                            >
                              মুছুন
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </article>

        <article className="card">
          <div className="card-header">
            <div>
              <h2>বাজারের ফর্দ (কী কী আনতে হবে)</h2>
              <p className="card-sub">বাজারে যাওয়ার আগে লিস্ট দেখুন বা টিক দিন</p>
            </div>
          </div>
          <form className="inline-form" onSubmit={handleAddShopping} noValidate>
            <div className="field">
              <label htmlFor="shop-item-name">আইটেম <span aria-hidden="true">*</span></label>
              <input
                type="text"
                id="shop-item-name"
                required
                placeholder="যেমন: চাল, আলু, তেল"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
              />
            </div>
            <div className="form-row-3">
              <div className="field">
                <label htmlFor="shop-qty">পরিমাণ</label>
                <input type="text" id="shop-qty" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="shop-unit">একক</label>
                <select id="shop-unit" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  {units.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="shop-priority">গুরুত্ব</label>
                <select id="shop-priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="normal">সাধারণ</option>
                  <option value="urgent">জরুরি</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-secondary btn-full" disabled={adding}>
              {adding ? 'যোগ হচ্ছে...' : 'ফর্দে যোগ করুন'}
            </button>
          </form>

          <ul className="shopping-ul">
            {shoppingList.length === 0 ? (
              <li className="hint">ফর্দে কোনো আইটেম নেই।</li>
            ) : (
              shoppingList.map((item) => (
                <li className={`shopping-li ${item.status === 'bought' ? 'is-bought' : ''}`} key={item.id}>
                  <label className="shopping-left">
                    <input
                      type="checkbox"
                      className="shopping-check"
                      checked={item.status === 'bought'}
                      onChange={() => toggleShoppingItem(item.id)}
                    />
                    <span>
                      <strong>{item.itemName}</strong> ({item.quantity} {item.unit}){' '}
                      {item.priority === 'urgent' && item.status === 'needed' && (
                        <span className="badge badge-red">জরুরি</span>
                      )}
                    </span>
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="মুছুন"
                    onClick={() => deleteShoppingItem(item.id)}
                  >
                    ✕
                  </button>
                </li>
              ))
            )}
          </ul>
        </article>
      </div>

      <article className="card">
        <div className="card-header">
          <div>
            <h2 id="bills-table-title">অন্যান্য শেয়ার্ড বিল</h2>
            <p className="card-sub">বাসা ভাড়া, গ্যাস, বিদ্যুৎ, ওয়াইফাই, বুয়া বিল ইত্যাদি</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpenBillModal}>
            + বিল যোগ করুন
          </button>
        </div>
        <div tabIndex={0} role="region" aria-labelledby="bills-table-title" className="table-wrapper">
          <table className="responsive-table">
            <thead>
              <tr>
                <th>তারিখ</th>
                <th>খাত ও বিবরণ</th>
                <th>কে দিয়েছে</th>
                <th>টাকা</th>
                <th>অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {bills.length === 0 ? (
                <tr><td colSpan={5}>এই মাসে কোনো বিল এন্ট্রি নেই।</td></tr>
              ) : (
                bills.map((b) => {
                  const canDel =
                    currentUser.role === 'manager' ||
                    b.addedByName === currentUser.name ||
                    b.paidByMemberId === currentUser.id;
                  return (
                    <tr key={b.id}>
                      <th>{b.date}</th>
                      <td data-label="খাত ও বিবরণ">
                        <span className="badge badge-amber">{b.category}</span>{' '}
                        <strong>{b.title}</strong>
                      </td>
                      <td data-label="কে দিয়েছে">{b.paidByName}</td>
                      <td data-label="টাকা"><strong>{fmtTk(b.amount)}</strong></td>
                      <td data-label="অ্যাকশন">
                        {canDel && (
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDeleteBill(b.id)}>
                            মুছুন
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
