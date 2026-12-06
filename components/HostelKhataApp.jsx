'use client';

import { useState, useEffect, useCallback } from 'react';
import AuthView from './AuthView';
import PwaManager from './PwaManager';
import {
  DashboardTab,
  MyHistoryTab,
  BazarTab,
  MenuTab,
  FinanceTab,
  DatabaseTab
} from './TabPanels';
import {
  BazarModal,
  DepositModal,
  BillModal,
  MenuModal,
  MemberModal,
  PasswordModal,
  ConfirmModal
} from './Modals';

function currentMonthStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const TABS = [
  { id: 'dashboard', icon: '🏠', label: 'ড্যাশবোর্ড ও হিসাব', shortLabel: 'হিসাব' },
  { id: 'my-history', icon: '👤', label: 'আমার হিসাব ও হিস্ট্রি', shortLabel: 'আমার' },
  { id: 'bazar', icon: '🛒', label: 'বাজার খাতা ও ফর্দ', shortLabel: 'বাজার' },
  { id: 'menu', icon: '🍽️', label: 'আজ ও ৭ দিনের খাবার', shortLabel: 'মেনু' },
  { id: 'finance', icon: '💰', label: 'জমা ও অন্যান্য বিল', shortLabel: 'বিল/জমা' },
  { id: 'database', icon: '☁️', label: 'সদস্য ও Google Sheet', shortLabel: 'ডাটাবেজ' }
];

export default function HostelKhataApp({ initialUser, initialDbMeta, initialHasUsers, initialSettings }) {
  const [user, setUser] = useState(initialUser);
  const [hasUsers, setHasUsers] = useState(initialHasUsers);
  const [settings, setSettings] = useState(initialSettings);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr());

  const [members, setMembers] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [bazarList, setBazarList] = useState([]);
  const [shoppingList, setShoppingList] = useState([]);
  const [menuData, setMenuData] = useState(null);
  const [deposits, setDeposits] = useState([]);
  const [bills, setBills] = useState([]);
  const [sheetsPreview, setSheetsPreview] = useState({ meta: initialDbMeta, sheets: [] });
  const [refreshKey, setRefreshKey] = useState(0);

  // Modals
  const [bazarOpen, setBazarOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [billOpen, setBillOpen] = useState(false);
  const [menuModalState, setMenuModalState] = useState({ open: false, initialMenu: null });
  const [memberOpen, setMemberOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [confirmState, setConfirmState] = useState({ open: false, message: '', onConfirm: null });

  // Toasts
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const loadAllData = useCallback(async () => {
    if (!user) return;
    try {
      const [
        memRes,
        dashRes,
        bazRes,
        shopRes,
        menuRes,
        depRes,
        billRes,
        sheetsRes
      ] = await Promise.all([
        fetch('/api/members'),
        fetch(`/api/dashboard?month=${encodeURIComponent(selectedMonth)}`),
        fetch(`/api/bazar?month=${encodeURIComponent(selectedMonth)}`),
        fetch('/api/shopping-list'),
        fetch('/api/menu'),
        fetch(`/api/deposits?month=${encodeURIComponent(selectedMonth)}`),
        fetch(`/api/bills?month=${encodeURIComponent(selectedMonth)}`),
        fetch('/api/sheets/preview')
      ]);

      if (dashRes.status === 401) {
        setUser(null);
        return;
      }

      const [memD, dashD, bazD, shopD, menuD, depD, billD, sheetsD] = await Promise.all([
        memRes.json(),
        dashRes.json(),
        bazRes.json(),
        shopRes.json(),
        menuRes.json(),
        depRes.json(),
        billRes.json(),
        sheetsRes.json()
      ]);

      if (memRes.ok) {
        setMembers(memD.members || []);
        setHasUsers((memD.members || []).length > 0);
      }
      if (dashRes.ok) {
        setDashboard(dashD);
        if (dashD.settings) setSettings(dashD.settings);
      }
      if (bazRes.ok) setBazarList(bazD.bazar || []);
      if (shopRes.ok) setShoppingList(shopD.items || []);
      if (menuRes.ok) setMenuData(menuD);
      if (depRes.ok) setDeposits(depD.deposits || []);
      if (billRes.ok) setBills(billD.bills || []);
      if (sheetsRes.ok) setSheetsPreview(sheetsD);
      setRefreshKey((k) => k + 1);
    } catch {
      showToast('ডাটা লোড করতে সমস্যা হয়েছে।', 'error');
    }
  }, [user, selectedMonth, showToast]);

  useEffect(() => {
    if (user) {
      loadAllData();
    }
  }, [user, loadAllData]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setDashboard(null);
    setHasUsers(true);
    showToast('সফলভাবে লগআউট হয়েছে।');
  }

  async function handleQuickPull() {
    const res = await fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ direction: 'pull' })
    });
    const d = await res.json();
    if (res.ok) {
      showToast('Google Sheet থেকে সর্বশেষ ডাটা আনা হয়েছে!', 'success');
      loadAllData();
    } else {
      showToast(d.error || 'সিঙ্ক করা যায়নি।', 'error');
    }
  }

  function askDelete(message, url) {
    setConfirmState({
      open: true,
      message,
      onConfirm: async () => {
        setConfirmState({ open: false, message: '', onConfirm: null });
        const res = await fetch(url, { method: 'DELETE' });
        if (res.ok) {
          showToast('মুছে ফেলা হয়েছে এবং Google Sheet আপডেট হয়েছে।', 'success');
          loadAllData();
        } else {
          const d = await res.json();
          showToast(d.error || 'মুছতে সমস্যা হয়েছে।', 'error');
        }
      }
    });
  }

  const hostelTitle = settings?.hostelName || 'হোস্টেল টালি খাতা';
  const googleConnected = Boolean(sheetsPreview?.meta?.google?.enabled);

  return (
    <>
      <PwaManager />
      <div className="toast-container" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            {t.message}
          </div>
        ))}
      </div>

      {!user ? (
        <AuthView
          hasUsers={hasUsers}
          hostelName={hostelTitle}
          onAuthSuccess={(u) => { setUser(u); setHasUsers(true); }}
          onSheetConnected={(nowHasUsers) => setHasUsers(Boolean(nowHasUsers))}
          showToast={showToast}
        />
      ) : (
        <div className="app-shell">
          <header className="topbar">
            <div className="topbar-inner">
              <div className="topbar-brand">
                <span className="brand-icon" aria-hidden="true">📒</span>
                <div>
                  <strong className="brand-name">{hostelTitle}</strong>
                  <span className="excel-pill">
                    {googleConnected ? '🟢 Google Sheet লাইভ' : '⚠ Google Sheet কানেক্ট করুন'}
                  </span>
                </div>
              </div>

              <div className="topbar-controls">
                <div>
                  <label htmlFor="month-selector" className="visually-hidden">মাস নির্বাচন করুন</label>
                  <input
                    type="month"
                    id="month-selector"
                    className="input-compact"
                    aria-label="মাস নির্বাচন"
                    value={selectedMonth}
                    onChange={(e) => {
                      if (/^\d{4}-\d{2}$/.test(e.target.value)) {
                        setSelectedMonth(e.target.value);
                      }
                    }}
                  />
                </div>

                {googleConnected ? (
                  <button type="button" className="btn btn-emerald btn-sm" onClick={handleQuickPull}>
                    ↻ Google Sheet সিঙ্ক
                  </button>
                ) : (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActiveTab('database')}>
                    ☁ Sheet সেটআপ
                  </button>
                )}

                <div className="user-chip">
                  <span>{user.name}</span>
                  <span className="role-badge">{user.role === 'manager' ? 'ম্যানেজার' : 'সদস্য'}</span>
                </div>

                <button type="button" className="btn btn-ghost btn-sm" onClick={handleLogout}>
                  লগআউট
                </button>
              </div>
            </div>

            <nav className="main-nav" aria-label="মূল মেনু">
              <div className="tablist-scroll" role="tablist" aria-label="হোস্টেল হিসাব বিভাগ">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`nav-${t.id}`}
                    aria-selected={activeTab === t.id}
                    className="nav-tab"
                    onClick={() => setActiveTab(t.id)}
                  >
                    <span className="nav-tab-icon" aria-hidden="true">{t.icon}</span>
                    <span className="nav-tab-full">{t.label}</span>
                    <span className="nav-tab-short">{t.shortLabel}</span>
                  </button>
                ))}
              </div>
            </nav>
          </header>

          <main className="main-content">
            <section className="quick-bar" aria-label="দ্রুত এন্ট্রি">
              <button type="button" className="btn btn-primary" onClick={() => setBazarOpen(true)}>
                + বাজার যোগ করুন
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setDepositOpen(true)}>
                ৳ টাকা জমা দিন
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setBillOpen(true)}>
                🧾 বিল/ভাড়া যোগ করুন
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setMenuModalState({ open: true, initialMenu: dashboard?.todayMenu || null })}
              >
                🍽 আজকের মেনু
              </button>
            </section>

            {activeTab === 'dashboard' && (
              <section role="tabpanel" aria-labelledby="nav-dashboard" tabIndex={0}>
                <DashboardTab
                  dashboard={dashboard}
                  currentUser={user}
                  onOpenMenuModal={(m) => setMenuModalState({ open: true, initialMenu: m })}
                  onGotoTab={(tabId) => setActiveTab(tabId)}
                />
              </section>
            )}

            {activeTab === 'my-history' && (
              <section role="tabpanel" aria-labelledby="nav-my-history" tabIndex={0}>
                <MyHistoryTab
                  selectedMonth={selectedMonth}
                  refreshKey={refreshKey}
                  onOpenBazarModal={() => setBazarOpen(true)}
                  onOpenDepositModal={() => setDepositOpen(true)}
                  onOpenBillModal={() => setBillOpen(true)}
                />
              </section>
            )}

            {activeTab === 'bazar' && (
              <section role="tabpanel" aria-labelledby="nav-bazar" tabIndex={0}>
                <BazarTab
                  bazarList={bazarList}
                  shoppingList={shoppingList}
                  currentUser={user}
                  settings={settings}
                  onOpenBazarModal={() => setBazarOpen(true)}
                  onDeleteBazar={(id) => askDelete('আপনি কি নিশ্চিতভাবে এই বাজারের এন্ট্রি মুছে ফেলতে চান?', `/api/bazar/${id}`)}
                  onRefresh={loadAllData}
                  showToast={showToast}
                />
              </section>
            )}

            {activeTab === 'menu' && (
              <section role="tabpanel" aria-labelledby="nav-menu" tabIndex={0}>
                <MenuTab
                  menuData={menuData}
                  onOpenMenuModal={(m) => setMenuModalState({ open: true, initialMenu: m })}
                />
              </section>
            )}

            {activeTab === 'finance' && (
              <section role="tabpanel" aria-labelledby="nav-finance" tabIndex={0}>
                <FinanceTab
                  deposits={deposits}
                  bills={bills}
                  currentUser={user}
                  onOpenDepositModal={() => setDepositOpen(true)}
                  onOpenBillModal={() => setBillOpen(true)}
                  onDeleteDeposit={(id) => askDelete('এই টাকা জমার এন্ট্রি কি মুছে ফেলবেন?', `/api/deposits/${id}`)}
                  onDeleteBill={(id) => askDelete('এই বিলের হিসাব কি মুছে ফেলবেন?', `/api/bills/${id}`)}
                />
              </section>
            )}

            {activeTab === 'database' && (
              <section role="tabpanel" aria-labelledby="nav-database" tabIndex={0}>
                <DatabaseTab
                  members={members}
                  currentUser={user}
                  settings={settings}
                  sheetsPreview={sheetsPreview}
                  onOpenMemberModal={() => setMemberOpen(true)}
                  onOpenPasswordModal={() => setPasswordOpen(true)}
                  onRefresh={loadAllData}
                  showToast={showToast}
                />
              </section>
            )}
          </main>

          {/* Modals */}
          <BazarModal
            open={bazarOpen}
            onClose={() => setBazarOpen(false)}
            members={members}
            currentUser={user}
            shoppingList={shoppingList}
            settings={settings}
            onSaved={loadAllData}
            showToast={showToast}
          />
          <DepositModal
            open={depositOpen}
            onClose={() => setDepositOpen(false)}
            members={members}
            currentUser={user}
            settings={settings}
            onSaved={loadAllData}
            showToast={showToast}
          />
          <BillModal
            open={billOpen}
            onClose={() => setBillOpen(false)}
            members={members}
            currentUser={user}
            settings={settings}
            onSaved={loadAllData}
            showToast={showToast}
          />
          <MenuModal
            open={menuModalState.open}
            onClose={() => setMenuModalState({ open: false, initialMenu: null })}
            initialMenu={menuModalState.initialMenu}
            onSaved={loadAllData}
            showToast={showToast}
          />
          <MemberModal
            open={memberOpen}
            onClose={() => setMemberOpen(false)}
            onSaved={loadAllData}
            showToast={showToast}
          />
          <PasswordModal
            open={passwordOpen}
            onClose={() => setPasswordOpen(false)}
            currentUser={user}
            showToast={showToast}
          />
          <ConfirmModal
            open={confirmState.open}
            message={confirmState.message}
            onCancel={() => setConfirmState({ open: false, message: '', onConfirm: null })}
            onConfirm={confirmState.onConfirm}
          />
        </div>
      )}
    </>
  );
}
