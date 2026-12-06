import { Link, usePage } from '@inertiajs/react';
import {
    ArrowLeftRight,
    BarChart3,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    LayoutDashboard,
    LogOut,
    Tags,
    Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

export const NAV_ITEMS = [
    {
        label: 'Dasbor',
        href: '/dashboard',
        match: '/dashboard',
        icon: LayoutDashboard,
        description: 'Ringkasan saldo & aktivitas',
    },
    {
        label: 'Atur Arus Kas',
        href: '/cashflow',
        match: '/cashflow',
        icon: BarChart3,
        description: 'Analisis pemasukan & pengeluaran',
    },
    {
        label: 'Catat Keluar Masuk',
        href: '/transactions',
        match: '/transactions',
        icon: ArrowLeftRight,
        description: 'Pemasukan, pengeluaran & transfer',
    },
    {
        label: 'Saldo & Rekening',
        href: '/accounts',
        match: '/accounts',
        icon: CreditCard,
        description: 'Bank, e-wallet & tunai',
    },
    {
        label: 'Kategori',
        href: '/categories',
        match: '/categories',
        icon: Tags,
        description: 'Atur kategori transaksi',
    },
];

export function SidebarContent({
    collapsed = false,
    onToggleCollapse,
    onNavigate,
    showCollapseButton = false,
}) {
    const { url, props } = usePage();
    const user = props?.auth?.user;

    return (
        <div className="flex h-full flex-col bg-card text-card-foreground">
            {/* Brand Header */}
            <div
                className={cn(
                    'flex h-16 items-center border-b px-4',
                    collapsed ? 'justify-center px-2' : 'justify-between'
                )}
            >
                <Link
                    href="/dashboard"
                    onClick={onNavigate}
                    className="flex items-center gap-2.5 overflow-hidden"
                >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                        <Wallet className="h-5 w-5" />
                    </div>
                    {!collapsed && (
                        <div className="flex flex-col leading-none">
                            <span className="text-base font-bold tracking-tight text-slate-900">
                                emoneyku
                            </span>
                            <span className="text-[11px] font-medium text-emerald-700">
                                Ledger & Arus Kas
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
                        {collapsed ? (
                            <ChevronRight className="h-4 w-4" />
                        ) : (
                            <ChevronLeft className="h-4 w-4" />
                        )}
                    </Button>
                )}
            </div>

            {/* Navigation Items */}
            <nav className="flex-1 space-y-1.5 overflow-y-auto p-3" aria-label="Navigasi utama">
                {!collapsed && (
                    <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Menu Utama
                    </p>
                )}
                {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = url === item.match || url.startsWith(`${item.match}?`) || url.startsWith(`${item.match}/`);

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
                                    ? 'bg-emerald-600 text-white shadow-sm'
                                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            )}
                        >
                            <Icon
                                className={cn(
                                    'h-5 w-5 shrink-0',
                                    active ? 'text-white' : 'text-slate-500 group-hover:text-slate-900'
                                )}
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                        </Link>
                    );
                })}
            </nav>

            <Separator />

            {/* User Footer */}
            <div className="p-3">
                {!collapsed && user && (
                    <div className="mb-2 flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2.5 border">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                            {user.name?.slice(0, 2).toUpperCase() || 'EM'}
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                        </div>
                    </div>
                )}

                <Link
                    href="/logout"
                    method="post"
                    as="button"
                    className={cn(
                        'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50',
                        collapsed && 'justify-center px-2'
                    )}
                    title={collapsed ? 'Keluar' : undefined}
                >
                    <LogOut className="h-4 w-4 shrink-0" />
                    {!collapsed && <span>Keluar</span>}
                </Link>
            </div>
        </div>
    );
}
