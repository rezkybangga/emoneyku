'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Save, Shield, Sparkles, Wallet } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SettingsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState({});

  const [form, setForm] = useState({
    app_name: 'emoneyku',
    app_tagline: 'Ledger & Arus Kas',
    login_title: 'Masuk ke Akun',
    login_subtitle: 'Kelola rekening, kategori, saldo, dan catatan keluar masuk Anda.',
    login_footer_text: 'TiDB Cloud Row-Level Locking • Next.js Vercel Ready',
    allow_registration: true,
    show_demo_login: true,
  });

  const [liveSettings, setLiveSettings] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.status === 401) {
        router.push('/login');
        return;
      }
      const meJson = await meRes.json();
      setUser(meJson.user);
      if (meJson.settings) {
        setForm(meJson.settings);
        setLiveSettings(meJson.settings);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFlash({});

    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) {
        setFlash({ error: json.message || 'Gagal menyimpan pengaturan.' });
        return;
      }
      setForm(json.settings);
      setLiveSettings(json.settings);
      setFlash({ success: json.message });
    } finally {
      setSaving(false);
    }
  };

  if (loading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (user && !['admin', 'superadmin'].includes(user.role)) {
    return (
      <AppLayout user={user} title="Pengaturan Aplikasi" subtitle="Akses terbatas">
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <Shield className="mx-auto h-10 w-10 text-rose-500" />
            <p className="font-semibold">Akses Khusus Administrator / Superadmin</p>
            <p className="text-sm text-muted-foreground">
              Hanya akun dengan role admin atau superadmin yang dapat mengubah pengaturan aplikasi dan laman login.
            </p>
          </CardContent>
        </Card>
      </AppLayout>
    );
  }

  return (
    <AppLayout
      user={user}
      settings={liveSettings}
      flash={flash}
      title="Pengaturan Aplikasi & Login"
      subtitle="Atur nama aplikasi (laman login & setelah login) serta tampilan halaman masuk"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Identitas Aplikasi & Teks Laman Login</CardTitle>
            <CardDescription>
              Perubahan nama aplikasi langsung diterapkan pada laman login, sidebar, dan judul browser setelah login.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="s-app-name">Nama Aplikasi</Label>
                  <Input
                    id="s-app-name"
                    placeholder="Contoh: emoneyku"
                    value={form.app_name}
                    onChange={(e) => setForm({ ...form, app_name: e.target.value })}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="s-tagline">Subjudul / Tagline Aplikasi</Label>
                  <Input
                    id="s-tagline"
                    placeholder="Contoh: Ledger & Arus Kas"
                    value={form.app_tagline}
                    onChange={(e) => setForm({ ...form, app_tagline: e.target.value })}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-login-title">Judul Kartu Login</Label>
                <Input
                  id="s-login-title"
                  placeholder="Masuk ke Akun"
                  value={form.login_title}
                  onChange={(e) => setForm({ ...form, login_title: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-login-sub">Deskripsi Laman Login</Label>
                <Input
                  id="s-login-sub"
                  placeholder="Kelola rekening, kategori, saldo, dan catatan keluar masuk Anda."
                  value={form.login_subtitle}
                  onChange={(e) => setForm({ ...form, login_subtitle: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="s-login-footer">Teks Footer Laman Login</Label>
                <Input
                  id="s-login-footer"
                  placeholder="TiDB Cloud Row-Level Locking"
                  value={form.login_footer_text}
                  onChange={(e) => setForm({ ...form, login_footer_text: e.target.value })}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2">
                <label className="flex items-center justify-between rounded-xl border p-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium">Izinkan Daftar Akun Baru</p>
                    <p className="text-xs text-muted-foreground">Tampilkan link Daftar di laman login</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    checked={form.allow_registration}
                    onChange={(e) => setForm({ ...form, allow_registration: e.target.checked })}
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border p-3.5 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium">Tombol Akun Demo</p>
                    <p className="text-xs text-muted-foreground">Tampilkan tombol Coba Akun Demo</p>
                  </div>
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    checked={form.show_demo_login}
                    onChange={(e) => setForm({ ...form, show_demo_login: e.target.checked })}
                  />
                </label>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>Simpan Pengaturan</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Live Preview Laman Login */}
        <Card className="bg-muted/40">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Pratinjau Laman Login
            </CardTitle>
            <CardDescription>Tampilan langsung saat pengguna belum masuk</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-xl border bg-background p-4 space-y-4">
              <div className="flex flex-col items-center text-center space-y-1">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <Wallet className="h-5 w-5" />
                </div>
                <p className="text-lg font-bold text-foreground">{form.app_name || 'emoneyku'}</p>
                <p className="text-xs text-muted-foreground">{form.app_tagline}</p>
              </div>

              <div className="rounded-xl border bg-card p-4 shadow-sm space-y-3">
                <div>
                  <p className="text-sm font-semibold">{form.login_title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{form.login_subtitle}</p>
                </div>
                <div className="h-8 rounded-md border bg-muted/50" />
                <div className="h-8 rounded-md border bg-muted/50" />
                <div className="h-8 rounded-md bg-emerald-600 text-white text-xs font-medium flex items-center justify-center">
                  Masuk
                </div>
                {form.show_demo_login && (
                  <div className="h-8 rounded-md border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center justify-center">
                    Coba Akun Demo Langsung
                  </div>
                )}
                {form.allow_registration && (
                  <p className="text-[11px] text-center text-muted-foreground">
                    Belum punya akun? <span className="text-emerald-700 dark:text-emerald-400 font-semibold">Daftar sekarang</span>
                  </p>
                )}
              </div>

              {form.login_footer_text && (
                <p className="text-[11px] text-center text-muted-foreground">{form.login_footer_text}</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
