const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { cookies, headers } = require('next/headers');
const { sheetsDb } = require('@/db/sheetsDb');

function resolveSecretPath() {
  const localDir = path.join(process.cwd(), 'data');
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    fs.accessSync(localDir, fs.constants.W_OK);
    return path.join(localDir, '.session_secret');
  } catch {
    const tmpDir = path.join('/tmp', 'heshab-data');
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, '.session_secret');
  }
}

const COOKIE_NAME = 'heshab_session';
const SECRET_PATH = resolveSecretPath();

function getSessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (globalThis.__heshabSessionSecret) return globalThis.__heshabSessionSecret;
  const dir = path.dirname(SECRET_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  let secret;
  if (fs.existsSync(SECRET_PATH)) {
    secret = fs.readFileSync(SECRET_PATH, 'utf8').trim();
  }
  if (!secret) {
    secret = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_PATH, secret, { mode: 0o600 });
  }
  globalThis.__heshabSessionSecret = secret;
  return secret;
}

function signToken(payload) {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getSessionSecret()).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    name: u.name,
    username: u.username,
    phone: u.phone,
    room: u.room,
    role: u.role,
    active: u.active !== false,
    createdAt: u.createdAt
  };
}

async function getCurrentUser() {
  const headerStore = await headers();
  const authHeader = headerStore.get('authorization') || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(COOKIE_NAME)?.value || '';

  const parsed = verifyToken(bearerToken) || verifyToken(cookieToken);
  if (!parsed) return null;
  const state = await sheetsDb.readState();
  const user = (state.Users || []).find((u) => u.id === parsed.userId && u.active !== false);
  return sanitizeUser(user);
}

function createSessionToken(user) {
  return signToken({
    userId: user.id,
    username: user.username,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000
  });
}

function attachSessionCookie(response, user, existingToken) {
  const token = existingToken || createSessionToken(user);
  response.cookies.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 30 * 24 * 60 * 60
  });
  return response;
}

function detachSessionCookie(response) {
  response.cookies.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0
  });
  return response;
}

function isValidDateStr(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

function isValidMonthStr(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}$/.test(s);
}

module.exports = {
  sanitizeUser,
  getCurrentUser,
  createSessionToken,
  attachSessionCookie,
  detachSessionCookie,
  isValidDateStr,
  isValidMonthStr
};
