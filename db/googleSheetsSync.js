const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function resolveWritableDir() {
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

const CONFIG_PATH = path.join(resolveWritableDir(), '.google_sheets_config.json');

/**
 * Loads Google Sheets configuration from environment variables or persisted local config file.
 */
function loadGoogleConfig() {
  let fileCfg = {};
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      fileCfg = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch {
    fileCfg = {};
  }

  const envScriptUrl = process.env.GOOGLE_APPS_SCRIPT_URL || '';
  const envSheetId = process.env.GOOGLE_SHEET_ID || '';
  let envClientEmail = process.env.GOOGLE_CLIENT_EMAIL || '';
  let envPrivateKey = process.env.GOOGLE_PRIVATE_KEY || '';

  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
    try {
      const parsed = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
      envClientEmail = parsed.client_email || envClientEmail;
      envPrivateKey = parsed.private_key || envPrivateKey;
    } catch {
      // Ignore malformed env JSON
    }
  }

  const mode = fileCfg.mode || (envSheetId && envClientEmail ? 'service_account' : 'apps_script');
  const appsScriptUrl = fileCfg.appsScriptUrl || envScriptUrl;
  const appsScriptSecret = fileCfg.appsScriptSecret || process.env.GOOGLE_APPS_SCRIPT_SECRET || '';
  const spreadsheetId = fileCfg.spreadsheetId || envSheetId;
  const clientEmail = fileCfg.clientEmail || envClientEmail;
  const privateKey = (fileCfg.privateKey || envPrivateKey || '').replace(/\\n/g, '\n');

  const hasAppsScript = Boolean(appsScriptUrl);
  const hasServiceAccount = Boolean(spreadsheetId && clientEmail && privateKey);
  const enabled = fileCfg.enabled !== undefined
    ? Boolean(fileCfg.enabled) && (hasAppsScript || hasServiceAccount)
    : (hasAppsScript || hasServiceAccount);

  return {
    enabled,
    mode: mode === 'service_account' && hasServiceAccount ? 'service_account' : 'apps_script',
    appsScriptUrl,
    appsScriptSecret,
    spreadsheetId,
    clientEmail,
    privateKey
  };
}

function saveGoogleConfig(nextCfg) {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const current = loadGoogleConfig();
  const merged = {
    enabled: nextCfg.enabled !== undefined ? Boolean(nextCfg.enabled) : current.enabled,
    mode: nextCfg.mode || current.mode,
    appsScriptUrl: nextCfg.appsScriptUrl !== undefined ? String(nextCfg.appsScriptUrl).trim() : current.appsScriptUrl,
    appsScriptSecret: nextCfg.appsScriptSecret !== undefined ? String(nextCfg.appsScriptSecret).trim() : current.appsScriptSecret,
    spreadsheetId: nextCfg.spreadsheetId !== undefined ? String(nextCfg.spreadsheetId).trim() : current.spreadsheetId,
    clientEmail: nextCfg.clientEmail !== undefined ? String(nextCfg.clientEmail).trim() : current.clientEmail,
    privateKey: nextCfg.privateKey !== undefined && String(nextCfg.privateKey).trim()
      ? String(nextCfg.privateKey).replace(/\\n/g, '\n').trim()
      : current.privateKey
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(merged, null, 2), { mode: 0o600 });
  return loadGoogleConfig();
}

/**
 * Generates an OAuth2 access token from a Google Service Account using Node crypto.
 */
async function getServiceAccountToken(clientEmail, privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now
    })
  ).toString('base64url');

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(privateKey, 'base64url');
  const jwt = `${header}.${claim}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Google OAuth token failed');
  }
  return data.access_token;
}

function serializeSheetsForSync(state, schemas) {
  const sheets = {};
  for (const [sheetName, columns] of Object.entries(schemas)) {
    const headers = columns.map((c) => c.header);
    const rows = (state[sheetName] || []).map((rec) =>
      columns.map((c) => {
        const v = rec[c.key];
        if (v === undefined || v === null) return '';
        return v;
      })
    );
    sheets[sheetName] = { headers, rows };
  }
  return sheets;
}

async function pushViaAppsScript(cfg, state, schemas) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(cfg.appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        secret: cfg.appsScriptSecret || '',
        sheets: serializeSheetsForSync(state, schemas)
      }),
      redirect: 'follow',
      signal: controller.signal
    });
    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error(`Apps Script returned non-JSON response (${res.status})`);
    }
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Apps Script error (${res.status})`);
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

async function pullViaAppsScript(cfg) {
  const url = new URL(cfg.appsScriptUrl);
  if (cfg.appsScriptSecret) url.searchParams.set('secret', cfg.appsScriptSecret);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url.toString(), { redirect: 'follow', signal: controller.signal });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Apps Script pull error (${res.status})`);
    }
    return data.sheets || {};
  } finally {
    clearTimeout(timer);
  }
}

async function pushViaServiceAccount(cfg, state, schemas) {
  const token = await getServiceAccountToken(cfg.clientEmail, cfg.privateKey);
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}`;
  const authHeaders = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  };

  // Ensure all worksheets exist
  const metaRes = await fetch(`${baseUrl}?fields=sheets.properties.title`, { headers: authHeaders });
  const meta = await metaRes.json();
  if (!metaRes.ok) throw new Error(meta.error?.message || 'Failed to read spreadsheet metadata');

  const existingTitles = new Set((meta.sheets || []).map((s) => s.properties.title));
  const missingTitles = Object.keys(schemas).filter((name) => !existingTitles.has(name));

  if (missingTitles.length > 0) {
    const createRes = await fetch(`${baseUrl}:batchUpdate`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        requests: missingTitles.map((title) => ({ addSheet: { properties: { title } } }))
      })
    });
    if (!createRes.ok) {
      const errData = await createRes.json();
      throw new Error(errData.error?.message || 'Failed to create missing sheets');
    }
  }

  // Clear existing ranges first
  const clearRanges = Object.keys(schemas).map((name) => `'${name}'!A:Z`);
  await fetch(`${baseUrl}/values:batchClear`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ ranges: clearRanges })
  });

  // Batch update all sheets
  const serialized = serializeSheetsForSync(state, schemas);
  const data = Object.entries(serialized).map(([name, spec]) => ({
    range: `'${name}'!A1`,
    majorDimension: 'ROWS',
    values: [spec.headers, ...spec.rows]
  }));

  const updateRes = await fetch(`${baseUrl}/values:batchUpdate`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      valueInputOption: 'USER_ENTERED',
      data
    })
  });
  if (!updateRes.ok) {
    const errData = await updateRes.json();
    throw new Error(errData.error?.message || 'Failed to update Google Sheet values');
  }
  return { ok: true, syncedAt: new Date().toISOString() };
}

async function pullViaServiceAccount(cfg, schemas) {
  const token = await getServiceAccountToken(cfg.clientEmail, cfg.privateKey);
  const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(cfg.spreadsheetId)}`;
  const ranges = Object.keys(schemas)
    .map((name) => `ranges=${encodeURIComponent(`'${name}'!A:Z`)}`)
    .join('&');
  const res = await fetch(`${baseUrl}/values:batchGet?${ranges}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || 'Failed to pull from Google Sheet');

  const result = {};
  for (const vr of data.valueRanges || []) {
    const title = String(vr.range || '').split('!')[0].replace(/^'|'$/g, '');
    result[title] = vr.values || [];
  }
  return result;
}

const syncState = globalThis.__googleSyncState || (globalThis.__googleSyncState = {
  lastSyncAt: null,
  lastDirection: null,
  lastError: null
});

async function pushToGoogleSheets(state, schemas) {
  const cfg = loadGoogleConfig();
  if (!cfg.enabled) return { skipped: true };
  try {
    if (cfg.mode === 'service_account') {
      await pushViaServiceAccount(cfg, state, schemas);
    } else {
      await pushViaAppsScript(cfg, state, schemas);
    }
    syncState.lastSyncAt = new Date().toISOString();
    syncState.lastDirection = 'push';
    syncState.lastError = null;
    return { ok: true, syncedAt: syncState.lastSyncAt };
  } catch (err) {
    syncState.lastError = err.message || 'Google Sheets sync failed';
    throw err;
  }
}

async function pullFromGoogleSheets(schemas) {
  const cfg = loadGoogleConfig();
  if (!cfg.enabled) throw new Error('Google Sheets কনফিগার করা নেই।');
  try {
    const rawSheets = cfg.mode === 'service_account'
      ? await pullViaServiceAccount(cfg, schemas)
      : await pullViaAppsScript(cfg);
    syncState.lastSyncAt = new Date().toISOString();
    syncState.lastDirection = 'pull';
    syncState.lastError = null;
    return rawSheets;
  } catch (err) {
    syncState.lastError = err.message || 'Google Sheets pull failed';
    throw err;
  }
}

function getGoogleSyncStatus() {
  const cfg = loadGoogleConfig();
  return {
    configured: Boolean(cfg.appsScriptUrl || (cfg.spreadsheetId && cfg.clientEmail && cfg.privateKey)),
    enabled: cfg.enabled,
    mode: cfg.mode,
    appsScriptUrl: cfg.appsScriptUrl,
    hasAppsScriptSecret: Boolean(cfg.appsScriptSecret),
    spreadsheetId: cfg.spreadsheetId,
    clientEmail: cfg.clientEmail,
    hasPrivateKey: Boolean(cfg.privateKey),
    lastSyncAt: syncState.lastSyncAt,
    lastDirection: syncState.lastDirection,
    lastError: syncState.lastError
  };
}

module.exports = {
  loadGoogleConfig,
  saveGoogleConfig,
  pushToGoogleSheets,
  pullFromGoogleSheets,
  getGoogleSyncStatus
};
