const crypto = require('crypto');
const { Pool } = require('pg');

const DEFAULT_SETTINGS = {
  hostelName: 'হোস্টেল টালি খাতা',
  billCategories: [
    'বাসা ভাড়া',
    'বুয়া/কুক বিল',
    'বিদ্যুৎ বিল',
    'গ্যাস বিল',
    'পানি বিল',
    'ইন্টারনেট/ওয়াইফাই',
    'ময়লা ও সার্ভিস',
    'অন্যান্য'
  ],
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

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function getPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (!globalThis.__neonPool) {
    globalThis.__neonPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000
    });
    globalThis.__neonPool.on('error', (err) => {
      console.warn('[NEON_POOL_ERROR]', err?.message || err);
    });
  }
  return globalThis.__neonPool;
}

async function queryWithRetry(sql, params = []) {
  const pool = getPool();
  try {
    return await pool.query(sql, params);
  } catch (err) {
    const msg = String(err?.message || '');
    if (/terminat|reset|timeout|ECONN/i.test(msg)) {
      return pool.query(sql, params);
    }
    throw err;
  }
}

async function ensureSchema() {
  if (globalThis.__neonSchemaReady) return;
  if (!globalThis.__neonSchemaPromise) {
    globalThis.__neonSchemaPromise = (async () => {
      const pool = getPool();
      await pool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          username TEXT UNIQUE NOT NULL,
          phone TEXT NOT NULL DEFAULT '',
          room TEXT NOT NULL DEFAULT '101',
          role TEXT NOT NULL DEFAULT 'member',
          password_hash TEXT NOT NULL,
          active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bazar (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          month TEXT NOT NULL,
          buyer_id TEXT NOT NULL,
          buyer_name TEXT NOT NULL,
          items_summary TEXT NOT NULL,
          items_json TEXT NOT NULL,
          total_amount DOUBLE PRECISION NOT NULL,
          payment_source TEXT NOT NULL DEFAULT 'personal_pocket',
          added_by_id TEXT NOT NULL,
          added_by_name TEXT NOT NULL,
          notes TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_bazar_month ON bazar(month);

        CREATE TABLE IF NOT EXISTS bazar_items (
          id TEXT PRIMARY KEY,
          bazar_id TEXT NOT NULL REFERENCES bazar(id) ON DELETE CASCADE,
          date TEXT NOT NULL,
          month TEXT NOT NULL,
          buyer_name TEXT NOT NULL,
          item_name TEXT NOT NULL,
          quantity TEXT NOT NULL,
          unit TEXT NOT NULL,
          price DOUBLE PRECISION NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bills (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          month TEXT NOT NULL,
          category TEXT NOT NULL,
          title TEXT NOT NULL,
          amount DOUBLE PRECISION NOT NULL,
          paid_by_member_id TEXT NOT NULL,
          paid_by_name TEXT NOT NULL,
          payment_source TEXT NOT NULL DEFAULT 'personal_pocket',
          split_among TEXT NOT NULL DEFAULT 'all_active',
          added_by_name TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_bills_month ON bills(month);

        CREATE TABLE IF NOT EXISTS shopping_list (
          id TEXT PRIMARY KEY,
          item_name TEXT NOT NULL,
          quantity TEXT NOT NULL,
          unit TEXT NOT NULL,
          estimated_price DOUBLE PRECISION NOT NULL DEFAULT 0,
          priority TEXT NOT NULL DEFAULT 'normal',
          status TEXT NOT NULL DEFAULT 'needed',
          added_by_name TEXT NOT NULL,
          bought_by_name TEXT NOT NULL DEFAULT '',
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS activity_log (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          month TEXT NOT NULL,
          user_id TEXT NOT NULL DEFAULT '',
          user_name TEXT NOT NULL DEFAULT '',
          action TEXT NOT NULL,
          category TEXT NOT NULL,
          summary TEXT NOT NULL,
          amount DOUBLE PRECISION NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);

      const defaultRows = [
        ['hostelName', DEFAULT_SETTINGS.hostelName],
        ['billCategories', DEFAULT_SETTINGS.billCategories.join(', ')],
        ['bazarUnits', DEFAULT_SETTINGS.bazarUnits.join(', ')],
        ['paymentMethods', DEFAULT_SETTINGS.paymentMethods.join(', ')]
      ];
      for (const [key, value] of defaultRows) {
        await pool.query(
          'INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING',
          [key, value]
        );
      }
      globalThis.__neonSchemaReady = true;
    })().catch((err) => {
      globalThis.__neonSchemaPromise = null;
      throw err;
    });
  }
  return globalThis.__neonSchemaPromise;
}

function mapUserRow(r) {
  if (!r) return null;
  return {
    id: r.id,
    name: r.name,
    username: r.username,
    phone: r.phone || '',
    room: r.room || '101',
    role: r.role || 'member',
    passwordHash: r.password_hash,
    active: r.active !== false,
    createdAt: r.created_at
  };
}

function mapBazarRow(r) {
  return {
    id: r.id,
    date: r.date,
    month: r.month,
    buyerId: r.buyer_id,
    buyerName: r.buyer_name,
    itemsSummary: r.items_summary,
    itemsJson: r.items_json,
    totalAmount: Number(r.total_amount) || 0,
    paymentSource: r.payment_source || 'personal_pocket',
    addedById: r.added_by_id,
    addedByName: r.added_by_name,
    notes: r.notes || '',
    createdAt: r.created_at
  };
}

function mapBillRow(r) {
  return {
    id: r.id,
    date: r.date,
    month: r.month,
    category: r.category,
    title: r.title,
    amount: Number(r.amount) || 0,
    paidByMemberId: r.paid_by_member_id,
    paidByName: r.paid_by_name,
    paymentSource: r.payment_source || 'personal_pocket',
    splitAmong: r.split_among || 'all_active',
    addedByName: r.added_by_name,
    createdAt: r.created_at
  };
}

function mapShoppingRow(r) {
  return {
    id: r.id,
    itemName: r.item_name,
    quantity: r.quantity,
    unit: r.unit,
    estimatedPrice: Number(r.estimated_price) || 0,
    priority: r.priority || 'normal',
    status: r.status || 'needed',
    addedByName: r.added_by_name,
    boughtByName: r.bought_by_name || '',
    createdAt: r.created_at
  };
}

function mapActivityRow(r) {
  return {
    id: r.id,
    date: r.date,
    month: r.month,
    userId: r.user_id || '',
    userName: r.user_name || '',
    action: r.action,
    category: r.category,
    summary: r.summary,
    amount: Number(r.amount) || 0,
    createdAt: r.created_at
  };
}

function getSettingsObj(stateOrRows) {
  const rows = Array.isArray(stateOrRows) ? stateOrRows : (stateOrRows?.Settings || []);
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

function computeSettlementTransfers(members) {
  const debtors = members
    .filter((m) => m.netBalance < -0.01)
    .map((m) => ({ id: m.memberId, name: m.name, remaining: round2(Math.abs(m.netBalance)) }))
    .sort((a, b) => b.remaining - a.remaining);

  const creditors = members
    .filter((m) => m.netBalance > 0.01)
    .map((m) => ({ id: m.memberId, name: m.name, remaining: round2(m.netBalance) }))
    .sort((a, b) => b.remaining - a.remaining);

  const transfers = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const amt = round2(Math.min(d.remaining, c.remaining));
    if (amt > 0.01) {
      transfers.push({
        fromId: d.id,
        fromName: d.name,
        toId: c.id,
        toName: c.name,
        amount: amt
      });
    }
    d.remaining = round2(d.remaining - amt);
    c.remaining = round2(c.remaining - amt);
    if (d.remaining <= 0.01) i++;
    if (c.remaining <= 0.01) j++;
  }
  return transfers;
}

function computeMonthSummary(state, month) {
  const users = state.Users || [];
  const activeUsers = users.filter((u) => u.active !== false);
  const bazarList = (state.Bazar || []).filter((b) => b.month === month);
  const billList = (state.Bills || []).filter((b) => b.month === month);

  const totalBazar = round2(bazarList.reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0));
  const totalBills = round2(billList.reduce((acc, b) => acc + (Number(b.amount) || 0), 0));

  const participatingIds = new Set(activeUsers.map((u) => u.id));
  bazarList.forEach((b) => { if (b.buyerId) participatingIds.add(b.buyerId); });
  billList.forEach((b) => { if (b.paidByMemberId) participatingIds.add(b.paidByMemberId); });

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

    const selfPaidBazar = round2(
      bazarList
        .filter((b) => b.buyerId === u.id)
        .reduce((acc, b) => acc + (Number(b.totalAmount) || 0), 0)
    );
    const selfPaidBills = round2(
      billList
        .filter((b) => b.paidByMemberId === u.id)
        .reduce((acc, b) => acc + (Number(b.amount) || 0), 0)
    );
    const selfPaid = round2(selfPaidBazar + selfPaidBills);
    const totalPaid = selfPaid;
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
      cashDeposited: 0,
      selfPaidBazar,
      selfPaidBills,
      selfPaid,
      totalPaid,
      netBalance,
      statusLabel: netBalance > 0.01 ? 'পাবে (Receivable)' : netBalance < -0.01 ? 'দিবে (Payable)' : 'সমান (Settled)'
    };
  });

  const totalExpense = round2(totalBazar + totalBills);
  const perPersonExpense = bazarTargets.length > 0 ? round2(totalExpense / bazarTargets.length) : 0;
  const settlements = computeSettlementTransfers(members);

  return {
    month,
    totalBazar,
    perPersonBazar: round2(perPersonBazar),
    totalBills,
    totalExpense,
    perPersonExpense,
    activeMemberCount: activeUsers.length,
    members,
    settlements
  };
}

async function withTransaction(fn) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Ignore rollback errors
    }
    throw err;
  } finally {
    client.release();
  }
}

async function insertActivityLog(client, { user, date, action, category, summary, amount = 0 }) {
  const dt = date || formatLocalDate(0);
  await client.query(
    `INSERT INTO activity_log (id, date, month, user_id, user_name, action, category, summary, amount, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      generateId('act'),
      dt,
      dt.slice(0, 7),
      user?.id || '',
      user?.name || '',
      action || 'add',
      category || 'general',
      summary || '',
      round2(amount),
      new Date().toISOString()
    ]
  );
}

const neonDb = {
  async readState() {
    await ensureSchema();
    const pool = getPool();
    const [uRes, bRes, blRes, sRes, aRes, stRes] = await Promise.all([
      pool.query('SELECT * FROM users ORDER BY created_at ASC'),
      pool.query('SELECT * FROM bazar ORDER BY date DESC, created_at DESC'),
      pool.query('SELECT * FROM bills ORDER BY date DESC, created_at DESC'),
      pool.query('SELECT * FROM shopping_list ORDER BY created_at DESC'),
      pool.query('SELECT * FROM activity_log ORDER BY date DESC, created_at DESC LIMIT 200'),
      pool.query('SELECT * FROM settings')
    ]);
    return {
      Users: uRes.rows.map(mapUserRow),
      Bazar: bRes.rows.map(mapBazarRow),
      Bills: blRes.rows.map(mapBillRow),
      Shopping_List: sRes.rows.map(mapShoppingRow),
      Activity_Log: aRes.rows.map(mapActivityRow),
      Settings: stRes.rows
    };
  },

  async getBootstrap() {
    await ensureSchema();
    const pool = getPool();
    const [cntRes, stRes] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS cnt FROM users'),
      pool.query('SELECT * FROM settings')
    ]);
    return {
      hasUsers: (cntRes.rows[0]?.cnt || 0) > 0,
      settings: getSettingsObj(stRes.rows)
    };
  },

  async getUserById(id) {
    if (!id) return null;
    await ensureSchema();
    const res = await queryWithRetry('SELECT * FROM users WHERE id = $1 LIMIT 1', [id]);
    return mapUserRow(res.rows[0]);
  },

  async findUserByLogin(rawId) {
    await ensureSchema();
    const raw = String(rawId || '').trim();
    const lower = raw.toLowerCase();
    const res = await queryWithRetry(
      `SELECT * FROM users WHERE LOWER(TRIM(username)) = $1 OR ($2 <> '' AND TRIM(phone) = $2) LIMIT 1`,
      [lower, raw]
    );
    return mapUserRow(res.rows[0]);
  },

  async listUsers() {
    await ensureSchema();
    const res = await getPool().query('SELECT * FROM users ORDER BY created_at ASC');
    return res.rows.map(mapUserRow);
  },

  async createUser({ name, username, phone = '', room = '101', role = null, passwordHash }) {
    return withTransaction(async (client) => {
      const dup = await client.query(
        'SELECT 1 FROM users WHERE LOWER(TRIM(username)) = $1 LIMIT 1',
        [username]
      );
      if (dup.rowCount > 0) throw new Error('DUPLICATE_USERNAME');

      const cnt = await client.query('SELECT COUNT(*)::int AS cnt FROM users');
      const resolvedRole = role || ((cnt.rows[0]?.cnt || 0) === 0 ? 'manager' : 'member');
      const record = {
        id: generateId('usr'),
        name,
        username,
        phone,
        room: room || '101',
        role: resolvedRole,
        passwordHash,
        active: true,
        createdAt: new Date().toISOString()
      };
      await client.query(
        `INSERT INTO users (id, name, username, phone, room, role, password_hash, active, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          record.id,
          record.name,
          record.username,
          record.phone,
          record.room,
          record.role,
          record.passwordHash,
          record.active,
          record.createdAt
        ]
      );
      return record;
    });
  },

  async updateUser(targetId, { name, phone, room, role, active, passwordHash }) {
    return withTransaction(async (client) => {
      const curRes = await client.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [targetId]);
      if (curRes.rowCount === 0) throw new Error('NOT_FOUND');
      const cur = mapUserRow(curRes.rows[0]);

      const nextName = name !== undefined ? (String(name).trim() || cur.name) : cur.name;
      const nextPhone = phone !== undefined ? String(phone).trim() : cur.phone;
      const nextRoom = room !== undefined ? String(room).trim() : cur.room;
      const nextRole = role !== undefined ? role : cur.role;
      const nextActive = typeof active === 'boolean' ? active : cur.active;
      const nextHash = passwordHash || cur.passwordHash;

      const updRes = await client.query(
        `UPDATE users SET name = $2, phone = $3, room = $4, role = $5, active = $6, password_hash = $7
         WHERE id = $1 RETURNING *`,
        [targetId, nextName, nextPhone, nextRoom, nextRole, nextActive, nextHash]
      );
      return mapUserRow(updRes.rows[0]);
    });
  },

  async listBazar(month) {
    await ensureSchema();
    const res = month
      ? await getPool().query('SELECT * FROM bazar WHERE month = $1 ORDER BY date DESC, created_at DESC', [month])
      : await getPool().query('SELECT * FROM bazar ORDER BY date DESC, created_at DESC');
    return res.rows.map(mapBazarRow);
  },

  async createBazar({ date, buyerId, notes, totalAmount, items, actingUser }) {
    return withTransaction(async (client) => {
      const bRes = await client.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [buyerId || actingUser.id]);
      const buyer = mapUserRow(bRes.rows[0]) || actingUser;
      const bazarId = generateId('baz');
      const month = date.slice(0, 7);
      const itemsSummary = items.length > 0
        ? items.map((it) => `${it.name} (${it.quantity} ${it.unit})`).join(', ')
        : (notes || 'সাধারণ বাজার');
      const createdAt = new Date().toISOString();

      const record = {
        id: bazarId,
        date,
        month,
        buyerId: buyer.id,
        buyerName: buyer.name,
        itemsSummary,
        itemsJson: JSON.stringify(items),
        totalAmount,
        paymentSource: 'personal_pocket',
        addedById: actingUser.id,
        addedByName: actingUser.name,
        notes,
        createdAt
      };

      await client.query(
        `INSERT INTO bazar (id, date, month, buyer_id, buyer_name, items_summary, items_json, total_amount, payment_source, added_by_id, added_by_name, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          record.id, record.date, record.month, record.buyerId, record.buyerName,
          record.itemsSummary, record.itemsJson, record.totalAmount, record.paymentSource,
          record.addedById, record.addedByName, record.notes, record.createdAt
        ]
      );

      for (let idx = 0; idx < items.length; idx++) {
        const it = items[idx];
        await client.query(
          `INSERT INTO bazar_items (id, bazar_id, date, month, buyer_name, item_name, quantity, unit, price)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [`${bazarId}_it_${idx + 1}`, bazarId, date, month, buyer.name, it.name, it.quantity, it.unit, it.price]
        );
      }

      await insertActivityLog(client, {
        user: actingUser,
        date,
        action: 'add',
        category: 'বাজার',
        summary: `${buyer.name}: ${itemsSummary}`,
        amount: totalAmount
      });

      return { ...record, items };
    });
  },

  async deleteBazar(id, actingUser) {
    return withTransaction(async (client) => {
      const curRes = await client.query('SELECT * FROM bazar WHERE id = $1 LIMIT 1', [id]);
      if (curRes.rowCount === 0) throw new Error('NOT_FOUND');
      const target = mapBazarRow(curRes.rows[0]);
      if (actingUser.role !== 'manager' && target.addedById !== actingUser.id && target.buyerId !== actingUser.id) {
        throw new Error('FORBIDDEN');
      }
      await client.query('DELETE FROM bazar WHERE id = $1', [id]);
      await insertActivityLog(client, {
        user: actingUser,
        date: target.date,
        action: 'delete',
        category: 'বাজার',
        summary: `মুছে ফেলা হয়েছে: ${target.itemsSummary}`,
        amount: target.totalAmount
      });
    });
  },

  async listBills(month) {
    await ensureSchema();
    const res = month
      ? await getPool().query('SELECT * FROM bills WHERE month = $1 ORDER BY date DESC, created_at DESC', [month])
      : await getPool().query('SELECT * FROM bills ORDER BY date DESC, created_at DESC');
    return res.rows.map(mapBillRow);
  },

  async createBill({ date, category, title, amount, paidByMemberId, splitAmong, actingUser }) {
    return withTransaction(async (client) => {
      const pRes = await client.query('SELECT * FROM users WHERE id = $1 LIMIT 1', [paidByMemberId || actingUser.id]);
      const payer = mapUserRow(pRes.rows[0]) || actingUser;
      const record = {
        id: generateId('bill'),
        date,
        month: date.slice(0, 7),
        category,
        title,
        amount,
        paidByMemberId: payer.id,
        paidByName: payer.name,
        paymentSource: 'personal_pocket',
        splitAmong: splitAmong || 'all_active',
        addedByName: actingUser.name,
        createdAt: new Date().toISOString()
      };
      await client.query(
        `INSERT INTO bills (id, date, month, category, title, amount, paid_by_member_id, paid_by_name, payment_source, split_among, added_by_name, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          record.id, record.date, record.month, record.category, record.title, record.amount,
          record.paidByMemberId, record.paidByName, record.paymentSource, record.splitAmong,
          record.addedByName, record.createdAt
        ]
      );
      await insertActivityLog(client, {
        user: actingUser,
        date,
        action: 'add',
        category: 'বিল',
        summary: `${category}: ${title} (${payer.name})`,
        amount
      });
      return record;
    });
  },

  async deleteBill(id, actingUser) {
    return withTransaction(async (client) => {
      const curRes = await client.query('SELECT * FROM bills WHERE id = $1 LIMIT 1', [id]);
      if (curRes.rowCount === 0) throw new Error('NOT_FOUND');
      const target = mapBillRow(curRes.rows[0]);
      if (actingUser.role !== 'manager' && target.addedByName !== actingUser.name && target.paidByMemberId !== actingUser.id) {
        throw new Error('FORBIDDEN');
      }
      await client.query('DELETE FROM bills WHERE id = $1', [id]);
      await insertActivityLog(client, {
        user: actingUser,
        date: target.date,
        action: 'delete',
        category: 'বিল',
        summary: `মুছে ফেলা হয়েছে: ${target.category} - ${target.title}`,
        amount: target.amount
      });
    });
  },

  async listShoppingList() {
    await ensureSchema();
    const res = await getPool().query(
      `SELECT * FROM shopping_list ORDER BY CASE WHEN status = 'needed' THEN 0 ELSE 1 END, created_at DESC`
    );
    return res.rows.map(mapShoppingRow);
  },

  async createShoppingItem({ itemName, quantity, unit, estimatedPrice, priority, actingUser }) {
    return withTransaction(async (client) => {
      const record = {
        id: generateId('shop'),
        itemName,
        quantity,
        unit,
        estimatedPrice,
        priority,
        status: 'needed',
        addedByName: actingUser.name,
        boughtByName: '',
        createdAt: new Date().toISOString()
      };
      await client.query(
        `INSERT INTO shopping_list (id, item_name, quantity, unit, estimated_price, priority, status, added_by_name, bought_by_name, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          record.id, record.itemName, record.quantity, record.unit, record.estimatedPrice,
          record.priority, record.status, record.addedByName, record.boughtByName, record.createdAt
        ]
      );
      return record;
    });
  },

  async toggleShoppingItem(id, actingUser) {
    return withTransaction(async (client) => {
      const curRes = await client.query('SELECT * FROM shopping_list WHERE id = $1 LIMIT 1', [id]);
      if (curRes.rowCount === 0) throw new Error('NOT_FOUND');
      const cur = mapShoppingRow(curRes.rows[0]);
      const nextStatus = cur.status === 'needed' ? 'bought' : 'needed';
      const nextBoughtBy = nextStatus === 'bought' ? actingUser.name : '';
      const upd = await client.query(
        'UPDATE shopping_list SET status = $2, bought_by_name = $3 WHERE id = $1 RETURNING *',
        [id, nextStatus, nextBoughtBy]
      );
      return mapShoppingRow(upd.rows[0]);
    });
  },

  async deleteShoppingItem(id) {
    return withTransaction(async (client) => {
      const del = await client.query('DELETE FROM shopping_list WHERE id = $1 RETURNING id', [id]);
      if (del.rowCount === 0) throw new Error('NOT_FOUND');
    });
  },

  async getSettings() {
    await ensureSchema();
    const res = await getPool().query('SELECT * FROM settings');
    return getSettingsObj(res.rows);
  },

  async updateSettings(body, actingUser) {
    return withTransaction(async (client) => {
      const setVal = async (key, val) => {
        const clean = String(val || '').trim();
        if (!clean) return;
        await client.query(
          `INSERT INTO settings (key, value) VALUES ($1, $2)
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
          [key, clean]
        );
      };

      if (body.hostelName !== undefined) await setVal('hostelName', body.hostelName);
      if (body.billCategories !== undefined) {
        const list = Array.isArray(body.billCategories) ? body.billCategories.join(', ') : String(body.billCategories);
        await setVal('billCategories', list);
      }
      if (body.bazarUnits !== undefined) {
        const list = Array.isArray(body.bazarUnits) ? body.bazarUnits.join(', ') : String(body.bazarUnits);
        await setVal('bazarUnits', list);
      }
      if (body.paymentMethods !== undefined) {
        const list = Array.isArray(body.paymentMethods) ? body.paymentMethods.join(', ') : String(body.paymentMethods);
        await setVal('paymentMethods', list);
      }

      const stRes = await client.query('SELECT * FROM settings');
      const updated = getSettingsObj(stRes.rows);
      await insertActivityLog(client, {
        user: actingUser,
        action: 'update',
        category: 'সেটিংস',
        summary: `হোস্টেল সেটিংস আপডেট (${updated.hostelName})`,
        amount: 0
      });
      return updated;
    });
  }
};

module.exports = {
  neonDb,
  getPool,
  ensureSchema,
  computeMonthSummary,
  getSettingsObj,
  generateId,
  formatLocalDate,
  round2
};
