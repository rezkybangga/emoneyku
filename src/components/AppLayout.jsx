'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Cpu,
  Crown,
  HardDrive,
  Menu,
  Plus,
  RotateCcw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { NAV_ITEMS, SidebarContent } from '@/components/AppSidebar';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function AppLayout({
  title,
  subtitle,
  actions,
  user,
  targetUser: initialTargetUser = null,
  isActingAs: initialIsActingAs = false,
  settings: initialSettings = null,
  flash = {},
  children,
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [settings, setSettings] = useState(
    initialSettings || { app_name: 'emoneyku', app_tagline: 'Ledger & Arus Kas' }
  );
  const [targetUser, setTargetUser] = useState(initialTargetUser);
  const [isActingAs, setIsActingAs] = useState(initialIsActingAs);
  const [metrics, setMetrics] = useState(null);

  const isAdminOrAbove = user?.role === 'admin' || user?.role === 'superadmin';

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (initialTargetUser !== null || initialIsActingAs) {
      setTargetUser(initialTargetUser);
      setIsActingAs(initialIsActingAs);
    }
  }, [initialTargetUser, initialIsActingAs]);

  useEffect(() => {
    if (initialSettings) {
      setSettings(initialSettings);
    }
    fetch('/api/auth/me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json) return;
        if (json.settings) setSettings(json.settings);
        setTargetUser(json.targetUser || null);
        setIsActingAs(Boolean(json.isActingAs));
      })
      .catch(() => {});
  }, [initialSettings, pathname]);

  useEffect(() => {
    if (!isAdminOrAbove) {
      setMetrics(null);
      return;
    }

    let cancelled = false;
    const loadMetrics = () => {
      fetch('/api/system/metrics', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!cancelled && json) setMetrics(json);
        })
        .catch(() => {});
    };

    loadMetrics();
    const timer = setInterval(loadMetrics, 20000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [isAdminOrAbove]);

  useEffect(() => {
    const appName = settings?.app_name || 'emoneyku';
    document.title = title ? `${title} — ${appName}` : appName;
  }, [title, settings]);

  const handleResetContext = async () => {
    await fetch('/api/superadmin/switch-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: null }),
    });
    setTargetUser(null);
    setIsActingAs(false);
    router.refresh();
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col lg:flex-row">
      {/* Desktop & Laptop Sidebar (lg+) */}
      <aside
        className={cn(
          'hidden lg:block shrink-0 border-r bg-card transition-all duration-200 sticky top-0 h-screen z-30',
          collapsed ? 'w-[76px]' : 'w-64'
        )}
      >
        <SidebarContent
          user={user}
          settings={settings}
          collapsed={collapsed}
          onToggleCollapse={() => setCollapsed((prev) => !prev)}
          showCollapseButton
        />
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="lg:hidden h-9 w-9 shrink-0"
                  aria-label="Buka menu navigasi"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SidebarContent
                  user={user}
                  settings={settings}
                  collapsed={false}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Wallet className="h-4 w-4" />
              </div>
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                {title || settings?.app_name || 'emoneyku'}
              </h1>
              {subtitle && (
                <p className="hidden truncate text-xs text-muted-foreground sm:block">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {isAdminOrAbove && metrics && (
              <div
                className="hidden sm:flex items-center gap-2 rounded-xl border bg-muted/60 px-2.5 py-1.5 text-[11px] font-medium text-foreground tabular-nums"
                title={`RAM: ${metrics.memory?.used_mb}/${metrics.memory?.total_mb} MB (${metrics.memory?.percent}%) • TiDB Tables: ${metrics.storage?.tables}`}
              >
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>CPU {metrics.cpu?.percent ?? 0}%</span>
                </span>
                <span className="h-3 w-[1px] bg-border" />
                <span className="inline-flex items-center gap-1">
                  <HardDrive className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>
                    Storage{' '}
                    {metrics.storage?.used_mb >= 1024
                      ? `${(metrics.storage.used_mb / 1024).toFixed(2)} GB`
                      : `${metrics.storage?.used_mb ?? 0} MB`}{' '}
                    ({metrics.storage?.percent ?? 0}%)
                  </span>
                </span>
              </div>
            )}

            <div className="hidden xl:flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{settings?.app_name || 'emoneyku'}</span>
            </div>

            <ThemeToggle />

            {actions}

            {user && (
              <div className="hidden sm:flex lg:hidden items-center gap-2 pl-1">
                {user.avatar_image ? (
                  <img
                    src={user.avatar_image}
                    alt={user.name || 'Avatar'}
                    className="h-8 w-8 rounded-full object-cover ring-2 ring-emerald-500/50"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/70 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                    {user.name?.slice(0, 2).toUpperCase() || 'EM'}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {isAdminOrAbove && metrics && (
          <div className="flex sm:hidden items-center justify-between gap-2 border-b bg-muted/50 px-4 py-1.5 text-[11px] font-medium text-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Cpu className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>CPU: {metrics.cpu?.percent ?? 0}%</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <HardDrive className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
              <span>
                Storage: {metrics.storage?.used_mb ?? 0} MB / {(metrics.storage?.limit_mb / 1024).toFixed(0)} GB (
                {metrics.storage?.percent ?? 0}%)
              </span>
            </span>
          </div>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
          {user?.role === 'superadmin' && isActingAs && targetUser && (
            <div className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/50 px-4 py-3 text-amber-950 dark:text-amber-100 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start sm:items-center gap-2.5 text-sm">
                <Crown className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-semibold">Mode Superadmin:</span> Sedang memantau data akun{' '}
                  <strong>{targetUser.name}</strong> ({targetUser.email})
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" variant="outline" className="bg-background h-8 text-xs" asChild>
                  <Link href="/superadmin">Ganti User</Link>
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 text-xs"
                  onClick={handleResetContext}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Data Saya</span>
                </Button>
              </div>
            </div>
          )}

          {flash?.success && (
            <Alert variant="success">
              <CheckCircle2 className="h-4 w-4" />
              <AlertDescription>{flash.success}</AlertDescription>
            </Alert>
          )}

          {flash?.error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{flash.error}</AlertDescription>
            </Alert>
          )}

          {children}
        </main>
      </div>

      {/* Mobile & Tablet Bottom Quick Nav (< lg) */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t bg-card/95 px-2 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] backdrop-blur lg:hidden"
      >
        {NAV_ITEMS.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium',
                active ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[68px]">
                {item.label === 'Atur Arus Kas' ? 'Arus Kas' : item.label}
              </span>
            </Link>
          );
        })}

        <Link
          href="/transactions"
          className="flex -mt-4 h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-background"
          title="Catat Keluar Masuk"
        >
          <Plus className="h-5 w-5" />
        </Link>

        {NAV_ITEMS.slice(3, 5).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium',
                active ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground'
              )}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[68px]">
                {item.label === 'Saldo & Rekening' ? 'Rekening' : item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
