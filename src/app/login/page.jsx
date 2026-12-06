'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Crown, Loader2, Lock, ShieldCheck, Sparkles, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [settings, setSettings] = useState({
    app_name: 'emoneyku',
    app_tagline: 'Manajemen arus kas & ledger keuangan presisi tinggi',
    login_title: 'Masuk ke Akun',
    login_subtitle: 'Kelola rekening, kategori, saldo, dan catatan keluar masuk Anda.',
    login_footer_text: 'TiDB Cloud Row-Level Locking • Next.js Vercel Ready',
    allow_registration: true,
    show_demo_login: true,
  });

  useEffect(() => {
    fetch('/api/settings/public', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.settings) {
          setSettings(json.settings);
          document.title = `Masuk — ${json.settings.app_name || 'emoneyku'}`;
        }
      })
      .catch(() => {});
  }, []);

  const redirectAfterLogin = (user) => {
    if (user?.role === 'superadmin') {
      router.push('/superadmin');
    } else {
      router.push('/dashboard');
    }
    router.refresh();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Gagal masuk.');
        return;
      }
      redirectAfterLogin(data.user);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole = 'admin') => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ demo: true, demoRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Gagal masuk akun demo.');
        return;
      }
      redirectAfterLogin(data.user);
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
            <Wallet className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{settings.app_name}</h1>
          <p className="text-sm text-muted-foreground">{settings.app_tagline}</p>
        </div>

        <Card className="border-slate-200/80 shadow-lg">
          <CardHeader>
            <CardTitle>{settings.login_title}</CardTitle>
            <CardDescription>{settings.login_subtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Kata Sandi</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                <span>Masuk</span>
              </Button>
            </form>

            {settings.show_demo_login && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  className="border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs"
                  onClick={() => handleDemoLogin('admin')}
                  disabled={loading}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Demo Admin</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-amber-200 text-amber-800 hover:bg-amber-50 text-xs"
                  onClick={() => handleDemoLogin('superadmin')}
                  disabled={loading}
                >
                  <Crown className="h-3.5 w-3.5" />
                  <span>Demo Superadmin</span>
                </Button>
              </div>
            )}

            {settings.allow_registration && (
              <div className="border-t pt-4 text-center text-sm text-muted-foreground">
                Belum punya akun?{' '}
                <Link href="/register" className="font-semibold text-emerald-700 hover:underline">
                  Daftar sekarang
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {settings.login_footer_text && (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground text-center">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{settings.login_footer_text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
