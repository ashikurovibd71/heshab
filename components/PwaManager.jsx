'use client';

import { useState, useEffect } from 'react';
import ModalDialog from './ModalDialog';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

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
      setModalOpen(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function triggerInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
      return;
    }
    setModalOpen(true);
  }

  return {
    canNativePrompt: Boolean(deferredPrompt),
    isIos,
    isStandalone,
    modalOpen,
    setModalOpen,
    triggerInstall
  };
}

export function PwaInstallModal({ open, onClose, isIos }) {
  const isHttpLan =
    typeof window !== 'undefined' &&
    window.location.protocol === 'http:' &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1';

  return (
    <ModalDialog open={open} onClose={onClose} titleId="pwa-install-title" small>
      <div className="dialog-form">
        <div className="dialog-header">
          <h1 id="pwa-install-title">📲 ফোনে অ্যাপ হিসেবে ইনস্টল করুন</h1>
          <button type="button" className="btn-close-dialog" onClick={onClose} aria-label="বন্ধ করুন">✕</button>
        </div>
        <div className="dialog-body">
          {isIos ? (
            <div className="install-steps">
              <p><strong>iPhone / iPad (Safari):</strong></p>
              <ol>
                <li>Safari-র নিচে <strong>Share (↑)</strong> আইকনে ট্যাপ করুন।</li>
                <li>নিচে স্ক্রল করে <strong>&ldquo;Add to Home Screen&rdquo;</strong> সিলেক্ট করুন।</li>
                <li>ডানদিকের ওপরে <strong>Add</strong> চাপুন — ফোনের হোম স্ক্রিনে অ্যাপ আইকন চলে আসবে!</li>
              </ol>
            </div>
          ) : (
            <div className="install-steps">
              <p><strong>Android ফোনে হোম স্ক্রিনে যোগ করার নিয়ম:</strong></p>
              <ol>
                <li>Chrome ব্রাউজারের ওপরে ডানদিকের <strong>⋮ (৩-ডট মেনু)</strong>-তে ট্যাপ করুন।</li>
                <li><strong>&ldquo;Add to Home screen&rdquo;</strong> বা <strong>&ldquo;Install app&rdquo;</strong>-এ ট্যাপ করুন।</li>
                <li><strong>Add / Install</strong> চাপলেই ফোনের অ্যাপ লিস্টে আইকন যুক্ত হবে।</li>
              </ol>
              {isHttpLan && (
                <p className="hint" style={{ marginTop: '0.75rem' }}>
                  টিপস: এখন লোকাল Wi-Fi (<code>http://</code>) থেকে চালানো হচ্ছে, তাই ব্রাউজার সরাসরি ইনস্টল পপআপ না দেখিয়ে মেনু থেকে যোগ করতে দেয়। HTTPS ডোমেইনে (যেমন Vercel) তুললে বাটনে চাপলেই সরাসরি ১-ক্লিকে ইনস্টল হবে।
                </p>
              )}
            </div>
          )}
        </div>
        <div className="dialog-footer">
          <button type="button" className="btn btn-primary" onClick={onClose} autoFocus>বুঝেছি</button>
        </div>
      </div>
    </ModalDialog>
  );
}
