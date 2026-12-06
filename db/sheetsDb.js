const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const {
  loadGoogleConfig,
  saveGoogleConfig,
  pushToGoogleSheets,
  pullFromGoogleSheets,
  getGoogleSyncStatus
} = require('./googleSheetsSync');

function resolveDataDir() {
  const localDir = path.join(process.cwd(), 'data');
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return localDir;
  } catch {
    const tmpDir = path.join('/tmp', 'heshab-data');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    return tmpDir;
  }
}

const DATA_DIR = resolveDataDir();
const CACHE_PATH = path.join(DATA_DIR, '.sheets_cache.json');
const TMP_CACHE_PATH = path.join(DATA_DIR, '.sheets_cache.tmp.json');

/**
 * Schema definition for every Google Sheet tab.
 */
const SHEET_SCHEMAS = {
  Users: [
    { header: 'id', key: 'id' },
    { header: 'name', key: 'name' },
    { header: 'username', key: 'username' },
    { header: 'phone', key: 'phone' },
    { header: 'room', key: 'room' },
    { header: 'role', key: 'role' },
    { header: 'passwordHash', key: 'passwordHash' },
    { header: 'active', key: 'active' },
    { header: 'createdAt', key: 'createdAt' }
  ],
  Bazar: [
    { header: 'id', key: 'id' },
    { header: 'date', key: 'date' },
    { header: 'month', key: 'month' },
    { header: 'buyerId', key: 'buyerId' },
    { header: 'buyerName', key: 'buyerName' },
    { header: 'itemsSummary', key: 'itemsSummary' },
    { header: 'itemsJson', key: 'itemsJson' },
    { header: 'totalAmount', key: 'totalAmount' },
    { header: 'paymentSource', key: 'paymentSource' },
    { header: 'addedById', key: 'addedById' },
    { header: 'addedByName', key: 'addedByName' },
    { header: 'notes', key: 'notes' },
    { header: 'createdAt', key: 'createdAt' }
  ],
  Bazar_Items: [
    { header: 'id', key: 'id' },
    { header: 'bazarId', key: 'bazarId' },
    { header: 'date', key: 'date' },
    { header: 'month', key: 'month' },
    { header: 'buyerName', key: 'buyerName' },
    { header: 'itemName', key: 'itemName' },
    { header: 'quantity', key: 'quantity' },
    { header: 'unit', key: 'unit' },
    { header: 'price', key: 'price' }
  ],
  Menu: [
    { header: 'id', key: 'id' },
    { header: 'date', key: 'date' },
    { header: 'dayName', key: 'dayName' },
    { header: 'breakfastMenu', key: 'breakfastMenu' },
    { header: 'lunchMenu', key: 'lunchMenu' },
    { header: 'dinnerMenu', key: 'dinnerMenu' },
    { header: 'status', key: 'status' },
    { header: 'notes', key: 'notes' },
    { header: 'updatedByName', key: 'updatedByName' },
    { header: 'updatedAt', key: 'updatedAt' }
  ],
  Deposits: [
    { header: 'id', key: 'id' },
    { header: 'date', key: 'date' },
    { header: 'month', key: 'month' },
    { header: 'memberId', key: 'memberId' },
    { header: 'memberName', key: 'memberName' },
    { header: 'amount', key: 'amount' },
    { header: 'method', key: 'method' },
    { header: 'note', key: 'note' },
    { header: 'addedByName', key: 'addedByName' },
    { header: 'createdAt', key: 'createdAt' }
  ],
  Bills: [
    { header: 'id', key: 'id' },
    { header: 'date', key: 'date' },
    { header: 'month', key: 'month' },
    { header: 'category', key: 'category' },
    { header: 'title', key: 'title' },
    { header: 'amount', key: 'amount' },
    { header: 'paidByMemberId', key: 'paidByMemberId' },
    { header: 'paidByName', key: 'paidByName' },
    { header: 'paymentSource', key: 'paymentSource' },
    { header: 'splitAmong', key: 'splitAmong' },
    { header: 'addedByName', key: 'addedByName' },
    { header: 'createdAt', key: 'createdAt' }
  ],
  Shopping_List: [
    { header: 'id', key: 'id' },
    { header: 'itemName', key: 'itemName' },
    { header: 'quantity', key: 'quantity' },
    { header: 'unit', key: 'unit' },
    { header: 'estimatedPrice', key: 'estimatedPrice' },
    { header: 'priority', key: 'priority' },
    { header: 'status', key: 'status' },
    { header: 'addedByName', key: 'addedByName' },
    { header: 'boughtByName', key: 'boughtByName' },
    { header: 'createdAt', key: 'createdAt' }
  ],
  Activity_Log: [
    { header: 'id', key: 'id' },
    { header: 'date', key: 'date' },
    { header: 'month', key: 'month' },
    { header: 'userId', key: 'userId' },
    { header: 'userName', key: 'userName' },
    { header: 'action', key: 'action' },
    { header: 'category', key: 'category' },
    { header: 'summary', key: 'summary' },
    { header: 'amount', key: 'amount' },
    { header: 'createdAt', key: 'createdAt' }
  ],
  Settings: [
    { header: 'key', key: 'key' },
    { header: 'value', key: 'value' }
  ],
  Monthly_Summary: [
    { header: 'month', key: 'month' },
    { header: 'memberName', key: 'memberName' },
    { header: 'room', key: 'room' },
    { header: 'bazarShare', key: 'bazarShare' },
    { header: 'billShare', key: 'billShare' },
    { header: 'totalExpense', key: 'totalExpense' },
    { header: 'cashDeposited', key: 'cashDeposited' },
    { header: 'selfPaid', key: 'selfPaid' },
    { header: 'totalPaid', key: 'totalPaid' },
    { header: 'netBalance', key: 'netBalance' },
    { header: 'statusLabel', key: 'statusLabel' }
  ]
};

const NUMERIC_FIELDS = new Set(['totalAmount', 'price', 'amount', 'estimatedPrice']);
const BOOLEAN_FIELDS = new Set(['active']);

const BENGALI_DAYS = [
  'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'
];

const DEFAULT_SETTINGS = {
  hostelName: 'হোস্টেল টালি খাতা',
  billCategories: ['বাসা ভাড়া', 'বুয়া/কুক বিল', 'বিদ্যুৎ বিল', 'গ্যাস বিল', 'পানি বিল', 'ইন্টারনেট/ওয়াইফাই', 'ময়লা ও সার্ভিস', 'অন্যান্য'],
  bazarUnits: ['কেজি', 'গ্রাম', 'লিটার', 'ডজন', 'পিস', 'প্যাকেট'],
  paymentMethods: ['Cash', 'bKash', 'Nagad', 'Rocket', 'Bank']
};

function generateId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function formatLocalDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getBengaliDayName(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return BENGALI_DAYS[dt.getDay()] || '';
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function appendActivityLog(draft, { user, date, action, category, summary, amount = 0 }) {
  if (!Array.isArray(draft.Activity_Log)) draft.Activity_Log = [];
  const dt = date || formatLocalDate(0);
  draft.Activity_Log.push({
    id: generateId('act'),
    date: dt,
    month: dt.slice(0, 7),
    userId: user?.id || '',
    userName: user?.name || '',
    action: action || 'add',
    category: category || 'general',
    summary: summary || '',
    amount: round2(amount),
    createdAt: new Date().toISOString()
  });
}

function normalizeCellValue(val, key) {
  if (val === null || val === undefined) return '';
  if (BOOLEAN_FIELDS.has(key)) {
    if (typeof val === 'boolean') return val;
    return String(val).toLowerCase() !== 'false' && String(val) !== '0';
  }
  if (NUMERIC_FIELDS.has(key)) {
    const num = Number(val);
    return Number.isFinite(num) ? num : 0;
  }
  return String(val);
}

function getSettingsObj(state) {
  const rows = state?.Settings || [];
  const map = new Map(rows.map((r) => [String(r.key || '').trim(), String(r.value || '').trim()]));
  const parseList = (key, fallback) => {
    const raw = map.get(key);
    if (!raw) return fallback;
    const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
    return items.length > 0 ? items : fallback;
  };
  return {
    hostelName: map.get('hostelName') || DEFAULT_SETTINGS.hostelName,
    billCategories: parseList('billCategories', DEFAULT_SETTINGS.billCategories),
    bazarUnits: parseList('bazarUnits', DEFAULT_SETTINGS.bazarUnits),
    paymentMethods: parseList('paymentMethods', DEFAULT_SETTINGS.paymentMethods)
  };
}

function computeMonthSummary(state, month) {
  const users = state.Users || [];
  const activeUsers = users.filter((u) => u.active !== false);
  const bazarList = (state.Bazar || []).filter((b) => b.month === month);
  const depositList = (state.Deposits || []).filter((d) => d.month === month);
  const billList = (state.Bills || []).filter((b) => b.month === month);

  const totalBazar = round2(bazarList.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0));
  const fundBazar = round2(
    bazarList
      .filter((b) => b.paymentSource !== 'personal_pocket')
      .reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0)
  );
  const personalBazar = round2(totalBazar - fundBazar);

  const totalBills = round2(billList.reduce((acc, b) => acc + (Number(b.amount) || 0), 0));
  const fundBills = round2(
    billList
      .filter((b) => b.paymentSource !== 'personal_pocket')
      .reduce((acc, b) => acc + (Number(b.amount) || 0), 0)
  );
  const totalDeposits = round2(depositList.reduce((acc, d) => acc + (Number(d.amount) || 0), 0));
  const cashInFund = round2(totalDeposits - fundBazar - fundBills);

  const participatingIds = new Set(activeUsers.map((u) => u.id));
  depositList.forEach((d) => participatingIds.add(d.memberId));
  bazarList.forEach((b) => { if (b.paymentSource === 'personal_pocket') participatingIds.add(b.buyerId); });
  billList.forEach((b) => { if (b.paymentSource === 'personal_pocket' && b.paidByMemberId) participatingIds.add(b.paidByMemberId); });

  const relevantUsers = users.filter((u) => participatingIds.has(u.id));
  const bazarTargets = activeUsers.length > 0 ? activeUsers : relevantUsers;
  const bazarTargetIds = new Set(bazarTargets.map((u) => u.id));
  const perPersonBazar = bazarTargets.length > 0 ? totalBazar / bazarTargets.length : 0;

  const billShareByMember = {};
  for (const u of relevantUsers) billShareByMember[u.id] = 0;

  for (const bill of billList) {
    const amount = Number(bill.amount) || 0;
    let targets = activeUsers.map((u) => u.id);
    if (bill.splitAmong && bill.splitAmong !== 'all_active') {
      const custom = String(bill.splitAmong).split(',').map((s) => s.trim()).filter(Boolean);
      if (custom.length > 0) targets = custom;
    }
    if (targets.length === 0 && relevantUsers.length > 0) {
      targets = relevantUsers.map((u) => u.id);
    }
    if (targets.length > 0) {
      const share = amount / targets.length;
      for (const tid of targets) {
        billShareByMember[tid] = (billShareByMember[tid] || 0) + share;
      }
    }
  }

  const members = relevantUsers.map((u) => {
    const bazarShare = bazarTargetIds.has(u.id) ? round2(perPersonBazar) : 0;
    const billShare = round2(billShareByMember[u.id] || 0);
    const totalExpense = round2(bazarShare + billShare);

    const cashDeposited = round2(
      depositList.filter((d) => d.memberId === u.id).reduce((acc, d) => acc + (Number(d.amount) || 0), 0)
    );
    const selfPaidBazar = round2(
      bazarList
        .filter((b) => b.buyerId === u.id && b.paymentSource === 'personal_pocket')
        .reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0)
    );
    const selfPaidBills = round2(
      billList
        .filter((b) => b.paidByMemberId === u.id && b.paymentSource === 'personal_pocket')
        .reduce((acc, b) => acc + (Number(b.amount) || 0), 0)
    );
    const selfPaid = round2(selfPaidBazar + selfPaidBills);
    const totalPaid = round2(cashDeposited + selfPaid);
    const netBalance = round2(totalPaid - totalExpense);

    return {
      memberId: u.id,
      name: u.name,
      username: u.username,
      room: u.room,
      role: u.role,
      active: u.active !== false,
      bazarShare,
      billShare,
      totalExpense,
      cashDeposited,
      selfPaidBazar,
      selfPaidBills,
      selfPaid,
      totalPaid,
      netBalance,
      statusLabel: netBalance > 0.01 ? 'পাবে (Receivable)' : netBalance < -0.01 ? 'দিবে (Payable)' : 'সমান (Settled)'
    };
  });

  return {
    month,
    totalBazar,
    fundBazar,
    personalBazar,
    perPersonBazar: round2(perPersonBazar),
    totalBills,
    fundBills,
    totalExpense: round2(totalBazar + totalBills),
    totalDeposits,
    cashInFund,
    activeMemberCount: activeUsers.length,
    members
  };
}

function buildAllMonthlySummaryRows(state) {
  const months = new Set([formatLocalDate(0).slice(0, 7)]);
  for (const col of ['Bazar', 'Deposits', 'Bills']) {
    for (const row of state[col] || []) {
      if (row.month) months.add(row.month);
    }
  }
  const sortedMonths = Array.from(months).sort().reverse();
  const rows = [];
  for (const month of sortedMonths) {
    const summary = computeMonthSummary(state, month);
    for (const m of summary.members) {
      rows.push({
        month,
        memberName: m.name,
        room: m.room,
        bazarShare: m.bazarShare,
        billShare: m.billShare,
        totalExpense: m.totalExpense,
        cashDeposited: m.cashDeposited,
        selfPaid: m.selfPaid,
        totalPaid: m.totalPaid,
        netBalance: m.netBalance,
        statusLabel: m.statusLabel
      });
    }
  }
  return rows;
}

function createEmptyState() {
  return {
    Users: [],
    Bazar: [],
    Bazar_Items: [],
    Menu: [],
    Deposits: [],
    Bills: [],
    Shopping_List: [],
    Activity_Log: [],
    Settings: [
      { key: 'hostelName', value: DEFAULT_SETTINGS.hostelName },
      { key: 'billCategories', value: DEFAULT_SETTINGS.billCategories.join(', ') },
      { key: 'bazarUnits', value: DEFAULT_SETTINGS.bazarUnits.join(', ') },
      { key: 'paymentMethods', value: DEFAULT_SETTINGS.paymentMethods.join(', ') }
    ],
    Monthly_Summary: []
  };
}

class SheetsDatabase {
  constructor() {
    this.state = null;
    this.lockPromise = Promise.resolve();
  }

  withLock(fn) {
    const run = this.lockPromise.then(() => fn());
    this.lockPromise = run.catch(() => {});
    return run;
  }

  _parseRawSheetsTable(rawSheets) {
    const parsed = createEmptyState();
    for (const [sheetName, columns] of Object.entries(SHEET_SCHEMAS)) {
      const table = rawSheets[sheetName];
      if (!Array.isArray(table) || table.length < 2) {
        if (sheetName !== 'Settings') parsed[sheetName] = [];
        continue;
      }
      const headers = table[0].map((h) => String(h || '').trim());
      const rows = [];
      for (let r = 1; r < table.length; r++) {
        const line = table[r] || [];
        const record = {};
        let hasAny = false;
        columns.forEach((col, idx) => {
          let colIdx = headers.indexOf(col.key);
          if (colIdx === -1) colIdx = idx;
          const norm = normalizeCellValue(line[colIdx], col.key);
          if (norm !== '' && norm !== undefined) hasAny = true;
          record[col.key] = norm;
        });
        if (hasAny) rows.push(record);
      }
      if (sheetName === 'Settings' && rows.length === 0) continue;
      parsed[sheetName] = rows;
    }
    parsed.Monthly_Summary = buildAllMonthlySummaryRows(parsed);
    return parsed;
  }

  _saveLocalCache(state) {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    state.Monthly_Summary = buildAllMonthlySummaryRows(state);
    fs.writeFileSync(TMP_CACHE_PATH, JSON.stringify(state), 'utf8');
    fs.renameSync(TMP_CACHE_PATH, CACHE_PATH);
  }

  async _ensureLoaded() {
    if (this.state) return;
    let localCached = null;
    if (fs.existsSync(CACHE_PATH)) {
      try {
        localCached = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
      } catch {
        localCached = null;
      }
    }

    if (loadGoogleConfig().enabled) {
      try {
        const raw = await pullFromGoogleSheets(SHEET_SCHEMAS);
        const pulled = this._parseRawSheetsTable(raw);
        // Never wipe non-empty local data if the remote Google Sheet is still empty
        const pulledHasData = (pulled.Users || []).length > 0 || (pulled.Bazar || []).length > 0;
        const localHasData = localCached && ((localCached.Users || []).length > 0 || (localCached.Bazar || []).length > 0);
        if (!pulledHasData && localHasData) {
          this.state = localCached;
          await pushToGoogleSheets(localCached, SHEET_SCHEMAS).catch(() => {});
          return;
        }
        this._saveLocalCache(pulled);
        this.state = pulled;
        return;
      } catch {
        // Fallback to local cache if Google Sheets unreachable
      }
    }
    if (localCached) {
      this.state = localCached;
      return;
    }
    this.state = createEmptyState();
    this._saveLocalCache(this.state);
  }

  async ensureReady() {
    return this.withLock(() => this._ensureLoaded());
  }

  async readState() {
    return this.withLock(async () => {
      await this._ensureLoaded();
      return JSON.parse(JSON.stringify(this.state));
    });
  }

  async mutate(mutatorFn) {
    return this.withLock(async () => {
      await this._ensureLoaded();
      const draft = JSON.parse(JSON.stringify(this.state));
      const result = await mutatorFn(draft);
      this._saveLocalCache(draft);
      this.state = draft;
      if (loadGoogleConfig().enabled) {
        try {
          await pushToGoogleSheets(draft, SHEET_SCHEMAS);
        } catch {
          // Local buffer saved; error recorded in sync status
        }
      }
      return result;
    });
  }

  async syncPushNow() {
    return this.withLock(async () => {
      await this._ensureLoaded();
      this._saveLocalCache(this.state);
      return pushToGoogleSheets(this.state, SHEET_SCHEMAS);
    });
  }

  async syncPullNow() {
    return this.withLock(async () => {
      const raw = await pullFromGoogleSheets(SHEET_SCHEMAS);
      const pulled = this._parseRawSheetsTable(raw);
      this._saveLocalCache(pulled);
      this.state = pulled;
      return getGoogleSyncStatus();
    });
  }

  async connectAndPull(cfgInput) {
    saveGoogleConfig(cfgInput);
    return this.syncPullNow();
  }

  getDbMeta() {
    return {
      google: getGoogleSyncStatus()
    };
  }
}

const sheetsDbInstance = globalThis.__sheetsDb || (globalThis.__sheetsDb = new SheetsDatabase());

module.exports = {
  sheetsDb: sheetsDbInstance,
  computeMonthSummary,
  getSettingsObj,
  appendActivityLog,
  generateId,
  formatLocalDate,
  getBengaliDayName,
  round2,
  SHEET_SCHEMAS
};
