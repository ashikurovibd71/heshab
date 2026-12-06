'use client';

const TOKEN_STORAGE_KEY = 'heshab_session_token';

export function getStoredToken() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  if (typeof window === 'undefined' || !token) return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearStoredToken() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Unified client fetch wrapper that always includes same-origin cookies,
 * disables HTTP caching, and attaches the signed session Bearer token
 * as a fallback for browsers/webviews/iframes where cookies may not persist.
 */
export function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getStoredToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return fetch(url, {
    ...options,
    credentials: 'same-origin',
    cache: 'no-store',
    headers
  });
}
