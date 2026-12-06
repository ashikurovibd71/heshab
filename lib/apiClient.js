'use client';

/**
 * Clean client fetch wrapper without localStorage caching.
 * Uses same-origin HttpOnly cookie plus an in-memory per-tab token
 * (cleared on logout/reload) so auth works even if a browser/webview drops cookies.
 */
let runtimeToken = '';

export function setRuntimeToken(token) {
  runtimeToken = token || '';
}

export function clearRuntimeToken() {
  runtimeToken = '';
}

export function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (runtimeToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${runtimeToken}`);
  }
  return fetch(url, {
    ...options,
    credentials: 'same-origin',
    cache: 'no-store',
    headers
  });
}
