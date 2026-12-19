'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowLeftRight,
  BarChart3,
  Car,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Crown,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings,
  Tags,
  Users,
  Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ThemeToggle } from '@/components/ThemeToggle';

export const NAV_ITEMS = [
  { label: 'Dasbor', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Atur Arus Kas', href: '/cashflow', icon: BarChart3 },
  { label: 'Catat Keluar Masuk', href: '/transactions', icon: ArrowLeftRight },
  { label: 'Saldo & Rekening', href: '/accounts', icon: CreditCard },
  { label: 'Kategori', href: '/categories', icon: Tags },
  { label: 'Catatan Kendaraan', href: '/vehicles', icon: Car },
  { label: 'Profil & Password', href: '/profile', icon: KeyRound },
];

export const ADMIN_NAV_ITEMS = [
  { label: 'Manajemen User', href: '/users', icon: Users },
  { label: 'Pengaturan', href: '/settings', icon: Settings },
];

export const SUPERADMIN_NAV_ITEMS = [
  { label: 'Panel Superadmin', href: '/superadmin', icon: Crown },
];

export function SidebarContent({
  user,
  settings = {},
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  showCollapseButton = false,
}) {
  const pathname = usePathname();
  const router = useRouter();

  const appName = settings?.app_name || 'emoneyku';
  const appTagline = settings?.app_tagline || 'Ledger & Arus Kas';
  const isSuperadmin = user?.role === 'superadmin';
  const isAdminOrAbove = user?.role === 'admin' || isSuperadmin;

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const renderNavLink = (item, accentAmber = false) => {
    const Icon = item.icon;
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        title={collapsed ? item.label : undefined}
        className={cn(
          'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
          collapsed && 'justify-center px-2',
          active
            ? accentAmber
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-emerald-600 text-white shadow-sm'
            : accentAmber
              ? 'text-amber-800 bg-amber-50/70 hover:bg-amber-100 dark:text-amber-300 dark:bg-amber-950/50 dark:hover:bg-amber-900/60'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
        )}
      >
        <Icon
          className={cn(
            'h-5 w-5 shrink-0',
            active
              ? 'text-white'
              : accentAmber
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 group-hover:text-slate-900 dark:text-slate-400 dark:group-hover:text-white'
          )}
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </Link>
    );
  };

  return (
    <div className="flex h-full flex-col bg-card text-card-foreground">
      <div
        className={cn(
          'flex h-16 items-center border-b px-4',
          collapsed ? 'justify-center px-2' : 'justify-between'
        )}
      >
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Wallet className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-none">
              <span className="text-base font-bold tracking-tight text-foreground truncate max-w-[130px]">
                {appName}
              </span>
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate max-w-[130px]">
                {appTagline}
              </span>
            </div>
          )}
        </Link>

        {showCollapseButton && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleCollapse}
            className="h-8 w-8 shrink-0 text-slate-500 hover:text-slate-900"
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </Button>
        )}
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="Navigasi utama">
        {isSuperadmin && (
          <div className="pb-2 space-y-1.5">
            {!collapsed && (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-amber-700">
                Superadmin
              </p>
            )}
            {SUPERADMIN_NAV_ITEMS.map((item) => renderNavLink(item, true))}
            <Separator className="my-2" />
          </div>
        )}

        {!collapsed && (
          <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Menu Utama
          </p>
        )}
        {NAV_ITEMS.map((item) => renderNavLink(item, false))}

        {isAdminOrAbove && (
          <div className="pt-3 space-y-1.5">
            {!collapsed ? (
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Administrasi
              </p>
            ) : (
              <Separator className="my-2" />
            )}
            {ADMIN_NAV_ITEMS.map((item) => renderNavLink(item, false))}
          </div>
        )}
      </nav>

      <Separator />

      <div className="p-3 space-y-2">
        {user && (
          collapsed ? (
            <div className="flex justify-center py-1" title={`${user.name} (${user.role || 'user'})`}>
              {user.avatar_image ? (
                <img
                  src={user.avatar_image}
                  alt={user.name || 'Avatar'}
                  className={cn(
                    'h-9 w-9 rounded-full object-cover ring-2',
                    isSuperadmin ? 'ring-amber-400/70' : 'ring-emerald-500/60'
                  )}
                />
              ) : (
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold',
                    isSuperadmin
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                  )}
                >
                  {user.name?.slice(0, 2).toUpperCase() || 'EM'}
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl bg-muted/60 px-3 py-2.5 border">
              {user.avatar_image ? (
                <img
                  src={user.avatar_image}
                  alt={user.name || 'Avatar'}
                  className={cn(
                    'h-9 w-9 shrink-0 rounded-full object-cover ring-2',
                    isSuperadmin ? 'ring-amber-400/70' : 'ring-emerald-500/60'
                  )}
                />
              ) : (
                <div
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold',
                    isSuperadmin
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                  )}
                >
                  {user.name?.slice(0, 2).toUpperCase() || 'EM'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                  <span
                    className={cn(
                      'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                      isSuperadmin
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300'
                    )}
                  >
                    {user.role || 'user'}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>
          )
        )}

        <div className={cn('flex items-center gap-2', collapsed && 'flex-col')}>
          <ThemeToggle showLabel={!collapsed} className={collapsed ? 'w-full' : 'flex-1'} />

          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/50 border border-transparent hover:border-rose-200 dark:hover:border-rose-900',
              collapsed ? 'w-full px-2' : 'shrink-0'
            )}
            title="Keluar"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Keluar</span>}
          </button>
        </div>
      </div>
    </div>
  );
}
