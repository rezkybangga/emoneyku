'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, CheckCircle2, Loader2, Send } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationToggle() {
  const [supported, setSupported] = useState(true);
  const [iosNeedsPwa, setIosNeedsPwa] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [checking, setChecking] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
    const isIos =
      /iphone|ipad|ipod/.test(ua) ||
      (typeof navigator !== 'undefined' &&
        navigator.platform === 'MacIntel' &&
        navigator.maxTouchPoints > 1);
    const isStandalone =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(display-mode: standalone)')?.matches ||
        window.navigator?.standalone === true);

    if (isIos && !isStandalone) {
      setIosNeedsPwa(true);
    }

    const hasSupport =
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window &&
      'Notification' in window;
    setSupported(hasSupport);

    if (!hasSupport) return;

    (async () => {
      try {
        const [reg, keyRes] = await Promise.all([
          navigator.serviceWorker.ready,
          fetch('/api/push/public-key', { cache: 'no-store' }),
        ]);
        const sub = await reg.pushManager.getSubscription();
        setIsSubscribed(Boolean(sub));
        if (keyRes.ok) {
          const json = await keyRes.json();
          setDeviceCount(Number(json.subscribedCount || 0));
        }
      } catch {
        // ignore initial check error
      }
    })();
  }, []);

  const handleEnable = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        setFeedback({
          type: 'error',
          text: 'Izin notifikasi ditolak browser. Aktifkan izin notifikasi di pengaturan browser/HP Anda.',
        });
        return;
      }

      const keyRes = await fetch('/api/push/public-key', { cache: 'no-store' });
      const keyJson = await keyRes.json();
      if (!keyRes.ok || !keyJson.publicKey) {
        setFeedback({ type: 'error', text: keyJson.message || 'Gagal mengambil kunci notifikasi.' });
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey),
        });
      }

      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      const saveJson = await saveRes.json();
      if (!saveRes.ok) {
        setFeedback({ type: 'error', text: saveJson.message || 'Gagal mengaktifkan notifikasi.' });
        return;
      }

      setIsSubscribed(true);
      setDeviceCount((prev) => Math.max(1, prev));
      setFeedback({ type: 'success', text: saveJson.message });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'Gagal mengaktifkan notifikasi Web Push (pastikan akses via HTTPS).',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      const endpoint = sub?.endpoint || '';
      if (sub) {
        await sub.unsubscribe();
      }
      await fetch('/api/push/subscribe', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      setIsSubscribed(false);
      setDeviceCount((prev) => Math.max(0, prev - 1));
      setFeedback({ type: 'success', text: 'Notifikasi pada perangkat ini dinonaktifkan.' });
    } catch {
      setFeedback({ type: 'error', text: 'Gagal menonaktifkan notifikasi.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/push/test', { method: 'POST' });
      const json = await res.json();
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: json.message || (res.ok ? 'Notifikasi tes terkirim.' : 'Gagal mengirim tes.'),
      });
    } finally {
      setTesting(false);
    }
  };

  const handleCheckNow = async () => {
    setChecking(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/cron/vehicle-reminders?force=1', { method: 'POST' });
      const json = await res.json();
      setFeedback({
        type: res.ok ? 'success' : 'error',
        text: json.message || 'Pengecekan selesai.',
      });
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card className="border-emerald-200/70 dark:border-emerald-900/70 bg-emerald-50/40 dark:bg-emerald-950/20">
      <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            {isSubscribed ? <BellRing className="h-5 w-5" /> : <Bell className="h-5 w-5" />}
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-foreground">
                Pengingat Notifikasi HP (Web Push PWA)
              </p>
              <Badge variant={isSubscribed ? 'success' : 'secondary'}>
                {isSubscribed
                  ? `Aktif${deviceCount > 1 ? ` (${deviceCount} perangkat)` : ''}`
                  : 'Belum Aktif'}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {iosNeedsPwa
                ? 'Di iPhone/iPad, instal emoneyku ke Layar Utama (Add to Home Screen) lalu buka dari ikon aplikasi untuk mengaktifkan notifikasi push.'
                : !supported
                  ? 'Browser ini belum mendukung Web Push Notification (gunakan Chrome/Edge Android atau Safari iOS 16.4+ PWA via HTTPS).'
                  : 'Kirim notifikasi otomatis ke HP saat Plan Servis sudah mendekati jadwal (H-3, H-1, hingga Hari-H) lengkap dengan estimasi budget.'}
            </p>
            {feedback && (
              <p
                className={`pt-1 text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {feedback.text}
              </p>
            )}
          </div>
        </div>

        {supported && !iosNeedsPwa && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {!isSubscribed ? (
              <Button size="sm" onClick={handleEnable} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
                <span>Aktifkan Notifikasi HP</span>
              </Button>
            ) : (
              <>
                <Button size="sm" variant="outline" onClick={handleTest} disabled={testing}>
                  {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  <span>Tes Notifikasi</span>
                </Button>
                <Button size="sm" variant="outline" onClick={handleCheckNow} disabled={checking}>
                  {checking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  )}
                  <span>Cek Plan Sekarang</span>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                  onClick={handleDisable}
                  disabled={busy}
                >
                  <BellOff className="h-3.5 w-3.5" />
                  <span>Matikan</span>
                </Button>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
