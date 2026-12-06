'use client';

import { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PwaManager() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    }

    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true;

    if (isStandalone) return;

    const alreadyDismissed = window.localStorage?.getItem('emoneyku_pwa_dismissed') === '1';
    setDismissed(alreadyDismissed);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos =
      /iphone|ipad|ipod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);

    if (isIos && !alreadyDismissed) {
      setShowIosGuide(true);
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleInstalled = () => {
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setShowIosGuide(false);
    setDeferredPrompt(null);
    try {
      window.localStorage?.setItem('emoneyku_pwa_dismissed', '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  if (dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-md lg:bottom-4 lg:left-auto lg:right-4">
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-card/95 p-3.5 shadow-xl backdrop-blur">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
          <Smartphone className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-xs font-bold text-foreground">Pasang Aplikasi di Perangkat Anda</p>

          {deferredPrompt ? (
            <>
              <p className="text-[11px] text-muted-foreground">
                Akses lebih cepat layar penuh di HP, Tablet Android, maupun Desktop.
              </p>
              <div className="pt-1">
                <Button type="button" size="sm" className="h-8 text-xs" onClick={handleInstallClick}>
                  <Download className="h-3.5 w-3.5" />
                  <span>Install Aplikasi</span>
                </Button>
              </div>
            </>
          ) : (
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Untuk iPhone/iPad: ketuk ikon <Share className="inline h-3.5 w-3.5 text-emerald-700" />{' '}
              <strong>Share</strong> di Safari lalu pilih <strong>Add to Home Screen</strong>.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          aria-label="Tutup banner install"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
