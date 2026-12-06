'use client';

import { useState, useEffect } from 'react';

export default function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || '';
    const iosDevice = /iPhone|iPad|iPod/i.test(ua) && !window.MSStream;
    setIsIos(iosDevice);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    const onBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isStandalone || dismissed) return null;
  if (!deferredPrompt && !isIos) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    if (isIos) {
      setShowIosGuide((v) => !v);
    }
  }

  return (
    <aside className="pwa-install-bar" aria-label="মোবাইল অ্যাপ ইনস্টলেশন">
      <div className="pwa-install-inner">
        <div className="pwa-install-text">
          <strong>📲 ফোনে অ্যাপ হিসেবে ব্যবহার করুন</strong>
          <span>হোম স্ক্রিনে ইনস্টল করলে সাধারণ মোবাইল অ্যাপের মতো খুলবে</span>
        </div>
        <div className="btn-group">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleInstallClick}>
            {deferredPrompt ? 'অ্যাপ ইনস্টল করুন' : 'আইফোনে সেভ করার নিয়ম'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            aria-label="বন্ধ করুন"
            onClick={() => setDismissed(true)}
          >
            ✕
          </button>
        </div>
      </div>
      {showIosGuide && isIos && (
        <div className="pwa-ios-guide">
          Safari ব্রাউজারের নিচের <strong>Share (↑)</strong> বাটনে ট্যাপ করুন এবং তারপর{' '}
          <strong>&ldquo;Add to Home Screen&rdquo;</strong> সিলেক্ট করুন।
        </div>
      )}
    </aside>
  );
}
