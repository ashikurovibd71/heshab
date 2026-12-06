'use client';

import { useState, useRef, useEffect } from 'react';
import { apiFetch, setStoredToken } from '@/lib/apiClient';

export default function AuthView({ hasUsers = true, hostelName = 'হোস্টেল টালি খাতা', onAuthSuccess, onSheetConnected, onInstallApp, showToast }) {
  const [mode, setMode] = useState(hasUsers ? 'login' : 'register');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showConnectSheet, setShowConnectSheet] = useState(false);
  const [bootstrapUrl, setBootstrapUrl] = useState('');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [connecting, setConnecting] = useState(false);

  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regRoom, setRegRoom] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);

  const loginUserRef = useRef(null);
  const regNameRef = useRef(null);
  const prevHasUsersRef = useRef(hasUsers);

  useEffect(() => {
    if (!prevHasUsersRef.current && hasUsers) {
      setMode('login');
    }
    prevHasUsersRef.current = hasUsers;
  }, [hasUsers]);

  async function handleLogin(e) {
    e.preventDefault();
    setError('');
    if (!loginUsername.trim() || !loginPassword) {
      setError('ইউজারনেম এবং পাসওয়ার্ড দিন।');
      loginUserRef.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'লগইন ব্যর্থ হয়েছে।');
        return;
      }
      if (data.token) setStoredToken(data.token);
      showToast(`স্বাগতম, ${data.user.name}!`, 'success');
      onAuthSuccess(data.user);
    } catch {
      setError('সার্ভারের সাথে সংযোগ করা যাচ্ছে না।');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError('');
    if (!regName.trim() || !regUsername.trim() || regPassword.length < 4) {
      setError('নাম, ইউজারনেম এবং কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।');
      regNameRef.current?.focus();
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          username: regUsername.trim(),
          room: regRoom.trim(),
          phone: regPhone.trim(),
          password: regPassword
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।');
        return;
      }
      if (data.token) setStoredToken(data.token);
      showToast(`অ্যাকাউন্ট তৈরি হয়েছে, স্বাগতম ${data.user.name}!`, 'success');
      onAuthSuccess(data.user);
    } catch {
      setError('সার্ভারের সাথে সংযোগ করা যাচ্ছে না।');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-badge" aria-hidden="true">📒</div>
          <div>
            <h1>{hostelName}</h1>
            <p className="subtitle">বাজার, ব্যক্তিগত হিস্ট্রি ও হোস্টেল হিসাব-নিকাশ</p>
          </div>
        </div>

        {!hasUsers && (
          <div className="demo-box" style={{ marginBlockStart: 0, marginBlockEnd: '1rem' }}>
            <p className="demo-title" style={{ margin: 0 }}>
              ✨ এটি নতুন খাতা। প্রথম অ্যাকাউন্ট তৈরি করলে আপনি স্বয়ংক্রিয়ভাবে <strong>হোস্টেল ম্যানেজার</strong> হিসেবে যুক্ত হবেন।
            </p>
            <div style={{ marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowConnectSheet((v) => !v)}
              >
                {showConnectSheet ? 'বন্ধ করুন' : '☁ আগে থেকেই Google Sheet থাকলে কানেক্ট করুন'}
              </button>
            </div>
            {showConnectSheet && (
              <div style={{ marginTop: '0.75rem' }}>
                <div className="field" style={{ marginBlockEnd: '0.5rem' }}>
                  <label htmlFor="boot-url">Apps Script Web App URL</label>
                  <input
                    type="text"
                    id="boot-url"
                    placeholder="https://script.google.com/macros/s/.../exec"
                    value={bootstrapUrl}
                    onChange={(e) => setBootstrapUrl(e.target.value)}
                  />
                </div>
                <div className="field" style={{ marginBlockEnd: '0.5rem' }}>
                  <label htmlFor="boot-secret">গোপন কোড (ঐচ্ছিক)</label>
                  <input
                    type="password"
                    id="boot-secret"
                    placeholder="ঐচ্ছিক"
                    value={bootstrapSecret}
                    onChange={(e) => setBootstrapSecret(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={connecting || !bootstrapUrl.trim()}
                  onClick={async () => {
                    setConnecting(true);
                    setError('');
                    try {
                      const res = await apiFetch('/api/sync', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          enabled: true,
                          mode: 'apps_script',
                          appsScriptUrl: bootstrapUrl.trim(),
                          appsScriptSecret: bootstrapSecret,
                          initialAction: 'pull'
                        })
                      });
                      const d = await res.json();
                      if (!res.ok) {
                        setError(d.error || 'Google Sheet কানেক্ট করা যায়নি।');
                        return;
                      }
                      showToast('Google Sheet থেকে সব তথ্য আনা হয়েছে!', 'success');
                      setShowConnectSheet(false);
                      if (onSheetConnected) onSheetConnected(d.hasUsers);
                    } finally {
                      setConnecting(false);
                    }
                  }}
                >
                  {connecting ? 'কানেক্ট হচ্ছে...' : 'Google Sheet কানেক্ট ও ডাটা আনুন'}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="auth-tabs" role="tablist" aria-label="অ্যাকাউন্ট প্রবেশ">
          <button
            type="button"
            id="tab-btn-login"
            role="tab"
            aria-selected={mode === 'login'}
            className="auth-tab-btn"
            onClick={() => { setMode('login'); setError(''); }}
          >
            লগইন করুন
          </button>
          <button
            type="button"
            id="tab-btn-register"
            role="tab"
            aria-selected={mode === 'register'}
            className="auth-tab-btn"
            onClick={() => { setMode('register'); setError(''); }}
          >
            নতুন সদস্য রেজিস্ট্রেশন
          </button>
        </div>

        {error && (
          <div className="alert-error" role="alert">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form aria-labelledby="tab-btn-login" onSubmit={handleLogin} noValidate>
            <div className="field">
              <label htmlFor="login-username">ইউজারনেম অথবা মোবাইল নম্বর <span aria-hidden="true">*</span></label>
              <input
                ref={loginUserRef}
                type="text"
                id="login-username"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                required
                placeholder="ইউজারনেম বা মোবাইল লিখুন"
                value={loginUsername}
                onChange={(e) => { setLoginUsername(e.target.value); if (error) setError(''); }}
              />
            </div>

            <div className="field">
              <label htmlFor="login-password">পাসওয়ার্ড <span aria-hidden="true">*</span></label>
              <div className="password-wrap">
                <input
                  type={showLoginPw ? 'text' : 'password'}
                  id="login-password"
                  name="password"
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                  placeholder="পাসওয়ার্ড লিখুন"
                  value={loginPassword}
                  onChange={(e) => { setLoginPassword(e.target.value); if (error) setError(''); }}
                />
                <button
                  type="button"
                  className="btn-toggle-pw"
                  aria-pressed={showLoginPw}
                  aria-label="পাসওয়ার্ড দেখুন"
                  onClick={() => setShowLoginPw((v) => !v)}
                >
                  {showLoginPw ? 'লুকান' : 'দেখুন'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? 'লগইন হচ্ছে...' : 'লগইন করে খাতায় ঢুকুন'}
            </button>
          </form>
        ) : (
          <form aria-labelledby="tab-btn-register" onSubmit={handleRegister} noValidate>
            <div className="field">
              <label htmlFor="reg-name">আপনার পুরো নাম <span aria-hidden="true">*</span></label>
              <input
                ref={regNameRef}
                type="text"
                id="reg-name"
                name="name"
                autoComplete="name"
                required
                placeholder="আপনার নাম লিখুন"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
              />
            </div>

            <div className="form-row-2">
              <div className="field">
                <label htmlFor="reg-username">ইউজারনেম (ইংরেজিতে) <span aria-hidden="true">*</span></label>
                <input
                  type="text"
                  id="reg-username"
                  name="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  pattern="[a-zA-Z0-9_.-]{3,24}"
                  required
                  placeholder="যেমন: sakib204"
                  value={regUsername}
                  onChange={(e) => setRegUsername(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="reg-room">রুম নং</label>
                <input
                  type="text"
                  id="reg-room"
                  name="room"
                  placeholder="যেমন: 204"
                  value={regRoom}
                  onChange={(e) => setRegRoom(e.target.value)}
                />
              </div>
            </div>

            <div className="field">
              <label htmlFor="reg-phone">মোবাইল নম্বর</label>
              <input
                type="tel"
                id="reg-phone"
                name="phone"
                autoComplete="tel"
                placeholder="017XXXXXXXX"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="reg-password">পাসওয়ার্ড (কমপক্ষে ৪ অক্ষর) <span aria-hidden="true">*</span></label>
              <div className="password-wrap">
                <input
                  type={showRegPw ? 'text' : 'password'}
                  id="reg-password"
                  name="password"
                  autoComplete="new-password"
                  minLength={4}
                  required
                  placeholder="নতুন পাসওয়ার্ড দিন"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-toggle-pw"
                  aria-pressed={showRegPw}
                  aria-label="পাসওয়ার্ড দেখুন"
                  onClick={() => setShowRegPw((v) => !v)}
                >
                  {showRegPw ? 'লুকান' : 'দেখুন'}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
              {submitting ? 'তৈরি হচ্ছে...' : 'অ্যাকাউন্ট তৈরি করুন'}
            </button>
          </form>
        )}

        <p className="auth-foot">
          আপনার হোস্টেলের সব হিসাব নিরাপদে ক্লাউড ডাটাবেজে সংরক্ষিত থাকে।
        </p>
        {onInstallApp && (
          <div style={{ marginTop: '0.85rem' }}>
            <button type="button" className="btn btn-emerald btn-full" onClick={onInstallApp}>
              📲 ফোনে অ্যাপ হিসেবে ডাউনলোড / ইনস্টল করুন
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
