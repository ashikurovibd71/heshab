'use client';

import { useState, useEffect } from 'react';
import ModalDialog from './ModalDialog';

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const FALLBACK_UNITS = ['কেজি', 'গ্রাম', 'লিটার', 'ডজন', 'পিস', 'প্যাকেট'];

export function BazarModal({ open, onClose, members, currentUser, shoppingList, settings, onSaved, showToast }) {
  const units = settings?.bazarUnits?.length ? settings.bazarUnits : FALLBACK_UNITS;
  const [date, setDate] = useState(todayStr());
  const [buyerId, setBuyerId] = useState('');
  const [paymentSource, setPaymentSource] = useState('hostel_fund');
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ name: '', quantity: '1', unit: units[0], price: '' }]);
  const [totalAmount, setTotalAmount] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(todayStr());
      setBuyerId(currentUser?.id || members[0]?.id || '');
      setPaymentSource('hostel_fund');
      setNotes('');
      setItems([{ name: '', quantity: '1', unit: units[0], price: '' }]);
      setTotalAmount('');
    }
  }, [open, currentUser, members]);

  function recalcTotal(nextItems) {
    const sum = nextItems.reduce((acc, it) => acc + (Number(it.price) || 0), 0);
    if (sum > 0) setTotalAmount(String(Math.round(sum * 100) / 100));
  }

  function updateItem(idx, patch) {
    const next = items.map((it, i) => (i === idx ? { ...it, ...patch } : it));
    setItems(next);
    recalcTotal(next);
  }

  function addItemRow() {
    setItems([...items, { name: '', quantity: '1', unit: units[0], price: '' }]);
  }

  function removeItemRow(idx) {
    const next = items.length > 1 ? items.filter((_, i) => i !== idx) : [{ name: '', quantity: '1', unit: units[0], price: '' }];
    setItems(next);
    recalcTotal(next);
  }

  function importFromShoppingList() {
    const needed = (shoppingList || []).filter((s) => s.status === 'needed');
    if (needed.length === 0) {
      showToast('ফর্দে কোনো বাকি আইটেম নেই।', 'error');
      return;
    }
    const imported = needed.map((s) => ({
      name: s.itemName,
      quantity: s.quantity || '1',
      unit: s.unit || 'কেজি',
      price: s.estimatedPrice > 0 ? String(s.estimatedPrice) : ''
    }));
    setItems(imported);
    recalcTotal(imported);
    showToast(`${imported.length}টি আইটেম ফর্দ থেকে আনা হয়েছে।`, 'success');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/bazar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          buyerId,
          paymentSource,
          notes,
          totalAmount: Number(totalAmount) || 0,
          items
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'সেভ করা যায়নি।', 'error');
        return;
      }
      showToast('বাজারের হিসাব Google Sheet ডাটাবেজে সেভ হয়েছে!', 'success');
      onClose();
      onSaved();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog open={open} onClose={onClose} titleId="bazar-modal-title">
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-header">
          <h1 id="bazar-modal-title">নতুন বাজার এন্ট্রি</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>

        <div className="dialog-body">
          <div className="form-row-3">
            <div className="field">
              <label htmlFor="baz-date">তারিখ <span aria-hidden="true">*</span></label>
              <input type="date" id="baz-date" value={date} onChange={(e) => setDate(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="baz-buyer">বাজারকারী <span aria-hidden="true">*</span></label>
              <select id="baz-buyer" value={buyerId} onChange={(e) => setBuyerId(e.target.value)} required>
                {members.filter((m) => m.active).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="baz-source">টাকা কোথা থেকে?</label>
              <select id="baz-source" value={paymentSource} onChange={(e) => setPaymentSource(e.target.value)}>
                <option value="hostel_fund">হোস্টেল ফান্ড / ম্যানেজার</option>
                <option value="personal_pocket">নিজের পকেট থেকে (সমন্বয় হবে)</option>
              </select>
            </div>
          </div>

          <div className="items-section">
            <div className="items-header">
              <h3>কী কী বাজার করলাম (আইটেম তালিকা)</h3>
              <div className="btn-group">
                <button type="button" className="btn btn-outline btn-sm" onClick={importFromShoppingList}>
                  ফর্দ থেকে আনুন
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addItemRow}>
                  + আইটেম
                </button>
              </div>
            </div>
            <div className="bazar-items-list">
              {items.map((it, idx) => (
                <div className="bazar-item-row" key={idx}>
                  <input
                    type="text"
                    className="item-name-input"
                    aria-label="আইটেমের নাম"
                    placeholder="যেমন: রুই মাছ / আলু"
                    value={it.name}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                  />
                  <input
                    type="text"
                    aria-label="পরিমাণ"
                    placeholder="পরিমাণ"
                    value={it.quantity}
                    onChange={(e) => updateItem(idx, { quantity: e.target.value })}
                  />
                  <select aria-label="একক" value={it.unit} onChange={(e) => updateItem(idx, { unit: e.target.value })}>
                    {units.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <input
                    type="number"
                    aria-label="দাম"
                    step="0.01"
                    min="0"
                    placeholder="দাম ৳"
                    value={it.price}
                    onChange={(e) => updateItem(idx, { price: e.target.value })}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    aria-label="আইটেম বাদ দিন"
                    onClick={() => removeItemRow(idx)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="baz-total">মোট টাকা (৳) <span aria-hidden="true">*</span></label>
              <input
                type="number"
                id="baz-total"
                step="0.01"
                min="0"
                required
                placeholder="আইটেমের দাম দিলে অটো যোগ হবে"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="baz-notes">নোট / মন্তব্য</label>
              <input
                type="text"
                id="baz-notes"
                placeholder="যেমন: শুক্রবারের বিশেষ বাজার"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'সেভ হচ্ছে...' : 'বাজার সেভ করুন'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

export function DepositModal({ open, onClose, members, currentUser, settings, onSaved, showToast }) {
  const methods = settings?.paymentMethods?.length ? settings.paymentMethods : ['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank'];
  const [date, setDate] = useState(todayStr());
  const [memberId, setMemberId] = useState('');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState(methods[0]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(todayStr());
      setMemberId(currentUser?.id || members[0]?.id || '');
      setAmount('');
      setMethod(methods[0]);
      setNote('');
    }
  }, [open, currentUser, members]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, memberId, amount: Number(amount), method, note })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'জমা সেভ করা যায়নি।', 'error');
        return;
      }
      showToast('টাকা জমা Google Sheet ডাটাবেজে সেভ হয়েছে!', 'success');
      onClose();
      onSaved();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog open={open} onClose={onClose} titleId="deposit-modal-title">
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-header">
          <h1 id="deposit-modal-title">টাকা জমা এন্ট্রি</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="dep-date">তারিখ <span aria-hidden="true">*</span></label>
              <input type="date" id="dep-date" value={date} onChange={(e) => setDate(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="dep-member">কে জমা দিলেন? <span aria-hidden="true">*</span></label>
              <select id="dep-member" value={memberId} onChange={(e) => setMemberId(e.target.value)} required>
                {members.filter((m) => m.active).map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="dep-amount">টাকার পরিমাণ (৳) <span aria-hidden="true">*</span></label>
              <input
                type="number"
                id="dep-amount"
                step="1"
                min="1"
                required
                placeholder="যেমন: 2000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="dep-method">মাধ্যম</label>
              <select id="dep-method" value={method} onChange={(e) => setMethod(e.target.value)}>
                {methods.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="dep-note">নোট</label>
            <input type="text" id="dep-note" placeholder="যেমন: মাসের ১ম কিস্তি" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'সেভ হচ্ছে...' : 'জমা সেভ করুন'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

const FALLBACK_CATEGORIES = [
  'বাসা ভাড়া',
  'বুয়া/কুক বিল',
  'বিদ্যুৎ বিল',
  'গ্যাস বিল',
  'পানি বিল',
  'ইন্টারনেট/ওয়াইফাই',
  'ময়লা ও সার্ভিস',
  'অন্যান্য'
];

export function BillModal({ open, onClose, members, currentUser, settings, onSaved, showToast }) {
  const categories = settings?.billCategories?.length ? settings.billCategories : FALLBACK_CATEGORIES;
  const activeMembers = members.filter((m) => m.active);
  const [date, setDate] = useState(todayStr());
  const [category, setCategory] = useState(categories[0]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidByMemberId, setPaidByMemberId] = useState('');
  const [paymentSource, setPaymentSource] = useState('hostel_fund');
  const [splitMode, setSplitMode] = useState('all_active');
  const [selectedSplitIds, setSelectedSplitIds] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(todayStr());
      setCategory(categories[0]);
      setTitle('');
      setAmount('');
      setPaidByMemberId(currentUser?.id || activeMembers[0]?.id || '');
      setPaymentSource('hostel_fund');
      setSplitMode('all_active');
      setSelectedSplitIds(activeMembers.map((m) => m.id));
    }
  }, [open, currentUser, members]);

  function toggleSplitMember(id) {
    setSelectedSplitIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (splitMode === 'custom' && selectedSplitIds.length === 0) {
      showToast('কমপক্ষে একজন সদস্য নির্বাচন করুন।', 'error');
      return;
    }
    setSaving(true);
    try {
      const splitAmong = splitMode === 'custom' ? selectedSplitIds.join(',') : 'all_active';
      const res = await fetch('/api/bills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          category,
          title,
          amount: Number(amount),
          paidByMemberId,
          paymentSource,
          splitAmong
        })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'বিল সেভ করা যায়নি।', 'error');
        return;
      }
      showToast('বিলের হিসাব Google Sheet ডাটাবেজে সেভ হয়েছে!', 'success');
      onClose();
      onSaved();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog open={open} onClose={onClose} titleId="bill-modal-title">
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-header">
          <h1 id="bill-modal-title">হোস্টেল বিল / অন্যান্য খরচ</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="bill-date">তারিখ <span aria-hidden="true">*</span></label>
              <input type="date" id="bill-date" value={date} onChange={(e) => setDate(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="bill-category">খাত <span aria-hidden="true">*</span></label>
              <select id="bill-category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="bill-title">বিবরণ <span aria-hidden="true">*</span></label>
            <input
              type="text"
              id="bill-title"
              required
              placeholder="যেমন: কারেন্ট বিল পরিশোধ"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="form-row-3">
            <div className="field">
              <label htmlFor="bill-amount">মোট টাকা (৳) <span aria-hidden="true">*</span></label>
              <input
                type="number"
                id="bill-amount"
                step="0.01"
                min="1"
                required
                placeholder="1200"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="bill-payer">পরিশোধকারী</label>
              <select id="bill-payer" value={paidByMemberId} onChange={(e) => setPaidByMemberId(e.target.value)}>
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="bill-source">টাকার উৎস</label>
              <select id="bill-source" value={paymentSource} onChange={(e) => setPaymentSource(e.target.value)}>
                <option value="hostel_fund">হোস্টেল ফান্ড</option>
                <option value="personal_pocket">নিজের পকেট থেকে</option>
              </select>
            </div>
          </div>
          <div className="items-section" style={{ marginBlockEnd: 0 }}>
            <div className="field" style={{ marginBlockEnd: splitMode === 'custom' ? '0.65rem' : 0 }}>
              <label htmlFor="bill-split-mode">বিলটি কাদের মধ্যে ভাগ হবে?</label>
              <select id="bill-split-mode" value={splitMode} onChange={(e) => setSplitMode(e.target.value)}>
                <option value="all_active">সকল সক্রিয় সদস্য ({activeMembers.length} জন)</option>
                <option value="custom">নির্দিষ্ট সদস্য বেছে নিন</option>
              </select>
            </div>
            {splitMode === 'custom' && (
              <div className="btn-group">
                {activeMembers.map((m) => (
                  <label key={m.id} className="user-chip" style={{ cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={selectedSplitIds.includes(m.id)}
                      onChange={() => toggleSplitMember(m.id)}
                    />
                    <span>{m.name}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'সেভ হচ্ছে...' : 'বিল সেভ করুন'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

export function MenuModal({ open, onClose, initialMenu, onSaved, showToast }) {
  const [date, setDate] = useState(todayStr());
  const [breakfastMenu, setBreakfastMenu] = useState('');
  const [lunchMenu, setLunchMenu] = useState('');
  const [dinnerMenu, setDinnerMenu] = useState('');
  const [status, setStatus] = useState('planned');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDate(initialMenu?.date || todayStr());
      setBreakfastMenu(initialMenu?.breakfastMenu || '');
      setLunchMenu(initialMenu?.lunchMenu || '');
      setDinnerMenu(initialMenu?.dinnerMenu || '');
      setStatus(initialMenu?.status === 'served' ? 'served' : 'planned');
      setNotes(initialMenu?.notes || '');
    }
  }, [open, initialMenu]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date, breakfastMenu, lunchMenu, dinnerMenu, status, notes })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'মেনু সেভ করা যায়নি।', 'error');
        return;
      }
      showToast('খাবারের মেনু সেভ হয়েছে!', 'success');
      onClose();
      onSaved();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog open={open} onClose={onClose} titleId="menu-modal-title">
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-header">
          <h1 id="menu-modal-title">খাবারের মেনু সেট/এডিট করুন</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="menu-date">তারিখ <span aria-hidden="true">*</span></label>
              <input type="date" id="menu-date" value={date} onChange={(e) => setDate(e.target.value)} required autoFocus />
            </div>
            <div className="field">
              <label htmlFor="menu-status">অবস্থা</label>
              <select id="menu-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="planned">পরিকল্পিত (Planned)</option>
                <option value="served">খাওয়া হয়েছে (Served)</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="menu-breakfast">সকালের খাবার (Breakfast)</label>
            <input
              type="text"
              id="menu-breakfast"
              placeholder="যেমন: পরোটা, ডাল ও ডিম ভাজি"
              value={breakfastMenu}
              onChange={(e) => setBreakfastMenu(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="menu-lunch">দুপুরের খাবার (Lunch)</label>
            <input
              type="text"
              id="menu-lunch"
              placeholder="যেমন: ভাত, রুই মাছ ও শাক"
              value={lunchMenu}
              onChange={(e) => setLunchMenu(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="menu-dinner">রাতের খাবার (Dinner)</label>
            <input
              type="text"
              id="menu-dinner"
              placeholder="যেমন: ভাত, মুরগির ঝোল ও ডাল"
              value={dinnerMenu}
              onChange={(e) => setDinnerMenu(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="menu-notes">নোট</label>
            <input type="text" id="menu-notes" placeholder="ঐচ্ছিক নোট" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'সেভ হচ্ছে...' : 'মেনু সেভ করুন'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

export function MemberModal({ open, onClose, onSaved, showToast }) {
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [room, setRoom] = useState('201');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('member');
  const [password, setPassword] = useState('1234');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setUsername('');
      setRoom('201');
      setPhone('');
      setRole('member');
      setPassword('1234');
    }
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, username, room, phone, role, password })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'সদস্য যোগ করা যায়নি।', 'error');
        return;
      }
      showToast('নতুন সদস্য Google Sheet ডাটাবেজে যোগ হয়েছে!', 'success');
      onClose();
      onSaved();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog open={open} onClose={onClose} titleId="member-modal-title">
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-header">
          <h1 id="member-modal-title">নতুন হোস্টেল সদস্য যোগ করুন</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          <div className="field">
            <label htmlFor="mem-name">পুরো নাম <span aria-hidden="true">*</span></label>
            <input type="text" id="mem-name" required autoFocus placeholder="যেমন: নাঈম ইসলাম" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="mem-username">ইউজারনেম (ইংরেজিতে) <span aria-hidden="true">*</span></label>
              <input
                type="text"
                id="mem-username"
                required
                autoCapitalize="none"
                spellCheck={false}
                placeholder="naim205"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="mem-room">রুম নং</label>
              <input type="text" id="mem-room" value={room} onChange={(e) => setRoom(e.target.value)} />
            </div>
          </div>
          <div className="form-row-2">
            <div className="field">
              <label htmlFor="mem-phone">মোবাইল</label>
              <input type="tel" id="mem-phone" placeholder="017XXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="mem-role">রোল</label>
              <select id="mem-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="member">সদস্য (Member)</option>
                <option value="manager">ম্যানেজার (Manager)</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="mem-password">প্রাথমিক পাসওয়ার্ড (ডিফল্ট: 1234)</label>
            <input type="text" id="mem-password" minLength={4} required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'যোগ হচ্ছে...' : 'সদস্য যোগ করুন'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

export function PasswordModal({ open, onClose, currentUser, showToast }) {
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setPassword('');
  }, [open]);

  async function handleSubmit(e) {
    e.preventDefault();
    if (password.length < 4) {
      showToast('নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/members/${currentUser.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে।', 'error');
        return;
      }
      showToast('পাসওয়ার্ড সফলভাবে আপডেট হয়েছে!', 'success');
      onClose();
    } catch {
      showToast('সার্ভার ত্রুটি।', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ModalDialog open={open} onClose={onClose} titleId="password-modal-title" small>
      <form className="dialog-form" onSubmit={handleSubmit} noValidate>
        <div className="dialog-header">
          <h1 id="password-modal-title">পাসওয়ার্ড পরিবর্তন করুন</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          <div className="field">
            <label htmlFor="new-pw-input">নতুন পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর) <span aria-hidden="true">*</span></label>
            <input
              type="password"
              id="new-pw-input"
              minLength={4}
              required
              autoFocus
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'আপডেট হচ্ছে...' : 'পাসওয়ার্ড আপডেট করুন'}
          </button>
        </div>
      </form>
    </ModalDialog>
  );
}

export function ConfirmModal({ open, message, onCancel, onConfirm }) {
  return (
    <ModalDialog open={open} onClose={onCancel} titleId="confirm-modal-title" small>
      <div className="dialog-form">
        <div className="dialog-header">
          <h1 id="confirm-modal-title">নিশ্চিত করুন</h1>
          <button type="button" className="btn-close-dialog" onClick={onCancel} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          <p>{message || 'আপনি কি নিশ্চিতভাবে এটি মুছে ফেলতে চান?'}</p>
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-ghost" onClick={onCancel} autoFocus>না, থাকুক</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>হ্যাঁ, মুছে ফেলুন</button>
        </div>
      </div>
    </ModalDialog>
  );
}
