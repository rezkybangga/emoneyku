'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/ThemeToggle';
import { cn } from '@/lib/utils';

function useTypewriterText(phrases, active = true) {
  const [text, setText] = useState('');
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!active || !phrases.length) return;

    const current = phrases[phraseIndex % phrases.length];
    let timeout;

    if (!isDeleting && text === current) {
      timeout = setTimeout(() => setIsDeleting(true), 1700);
    } else if (isDeleting && text === '') {
      setIsDeleting(false);
      setPhraseIndex((prev) => (prev + 1) % phrases.length);
    } else {
      const speed = isDeleting ? 35 : 68;
      timeout = setTimeout(() => {
        setText((prev) =>
          isDeleting ? current.slice(0, prev.length - 1) : current.slice(0, prev.length + 1)
        );
      }, speed);
    }

    return () => clearTimeout(timeout);
  }, [text, isDeleting, phraseIndex, phrases, active]);

  return text;
}

const EMAIL_PHRASES = [
  'nama@email.com',
  'masukkan email akun Anda...',
  'contoh: rezky@emoneyku.id',
];

const PASSWORD_PHRASES = [
  'Masukkan kata sandi Anda...',
  'Ketik sandi akun rahasia...',
  'Minimal 8 karakter aman...',
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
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

  const animatedEmailText = useTypewriterText(EMAIL_PHRASES, !email);
  const animatedPasswordText = useTypewriterText(PASSWORD_PHRASES, !password);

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
    <div className="relative min-h-screen overflow-hidden bg-background flex items-center justify-center p-4 sm:p-6">
      <div className="fixed right-4 top-4 z-30">
        <ThemeToggle className="bg-card/80 backdrop-blur" />
      </div>

      {/* Decorative Fintech Background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(16,185,129,0.14),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(20,184,166,0.12),transparent_45%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.12]"
        style={{
          backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      <div className="relative z-10 w-full max-w-[430px] space-y-6 animate-fade-up">
        {/* Animated Top Brand & Logo */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="relative flex items-center justify-center">
            <span className="animate-pulse-ring absolute h-16 w-16 rounded-2xl bg-emerald-400/40" />
            <div className="animate-logo-float relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 via-emerald-600 to-teal-700 text-white shadow-lg shadow-emerald-600/25 ring-4 ring-background">
              <span
                aria-hidden="true"
                className="animate-logo-shine pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/35 to-transparent"
              />
              <Wallet className="relative z-10 h-7 w-7" />
            </div>
          </div>

          <div className="space-y-1">
            <h1 className="animate-text-gradient bg-gradient-to-r from-slate-900 via-emerald-700 to-slate-900 dark:from-white dark:via-emerald-400 dark:to-white bg-clip-text text-2xl sm:text-3xl font-extrabold tracking-tight text-transparent">
              {settings.app_name}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-muted-foreground">
              {settings.app_tagline}
            </p>
          </div>
        </div>

        {/* Pro Login Card */}
        <Card className="overflow-hidden border-border bg-card/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(15,23,42,0.08)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          <div className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-600" />
          <CardHeader className="pb-4">
            <CardTitle className="text-xl font-bold text-foreground">
              {settings.login_title}
            </CardTitle>
            <CardDescription className="text-muted-foreground leading-relaxed">
              {settings.login_subtitle}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Email / User Field with Animated Moving Text */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Email / Akun
                </Label>
                <div className="relative">
                  <Mail
                    className={cn(
                      'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors',
                      emailFocused ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
                    )}
                  />
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    onChange={(e) => setEmail(e.target.value)}
                    className="peer h-11 pl-10 pr-4 bg-muted/50 border-border focus:bg-background transition-all"
                    required
                  />
                  {!email && (
                    <div
                      aria-hidden="true"
                      className="animated-placeholder pointer-events-none absolute inset-y-0 left-10 right-3 flex items-center overflow-hidden text-sm text-muted-foreground select-none transition-opacity"
                    >
                      <span className="truncate">{animatedEmailText}</span>
                      <span className="animate-caret ml-0.5 inline-block h-4 w-[1.5px] bg-emerald-500" />
                    </div>
                  )}
                </div>
              </div>

              {/* Password Field with Animated Moving Text + Toggle Visibility */}
              <div className="space-y-1.5">
                <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Kata Sandi
                </Label>
                <div className="relative">
                  <KeyRound
                    className={cn(
                      'pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 transition-colors',
                      passwordFocused ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
                    )}
                  />
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    onChange={(e) => setPassword(e.target.value)}
                    className="peer h-11 pl-10 pr-10 bg-muted/50 border-border focus:bg-background transition-all"
                    required
                  />
                  {!password && (
                    <div
                      aria-hidden="true"
                      className="animated-placeholder pointer-events-none absolute inset-y-0 left-10 right-10 flex items-center overflow-hidden text-sm text-muted-foreground select-none transition-opacity"
                    >
                      <span className="truncate">{animatedPasswordText}</span>
                      <span className="animate-caret ml-0.5 inline-block h-4 w-[1.5px] bg-emerald-500" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                className="group h-11 w-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-md shadow-emerald-600/20 text-sm font-semibold text-white transition-all"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Lock className="h-4 w-4" />
                )}
                <span>Masuk ke Sistem</span>
                {!loading && (
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                )}
              </Button>
            </form>

            {settings.show_demo_login && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 text-xs h-9"
                  onClick={() => handleDemoLogin('admin')}
                  disabled={loading}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Demo Admin</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/60 text-xs h-9"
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
                <Link href="/register" className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
                  Daftar sekarang
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {settings.login_footer_text && (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground text-center">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>{settings.login_footer_text}</span>
          </div>
        )}
      </div>
    </div>
  );
}
