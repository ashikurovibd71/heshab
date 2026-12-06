'use client';

/**
 * Clean client fetch wrapper without localStorage caching.
 * All user and ledger data comes realtime from Neon PostgreSQL via the server API,
 * using only the browser's same-origin HttpOnly cookie for authentication.
 */
export function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  return fetch(url, {
    ...options,
    credentials: 'same-origin',
    cache: 'no-store',
    headers
  });
}
