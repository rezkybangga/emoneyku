import { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    Menu,
    Plus,
    ShieldCheck,
    Wallet,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { NAV_ITEMS, SidebarContent } from '@/components/AppSidebar';

export default function AppLayout({
    title,
    subtitle,
    actions,
    children,
}) {
    const { url, props } = usePage();
    const flash = props?.flash || {};
    const user = props?.auth?.user;

    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    useEffect(() => {
        setMobileOpen(false);
    }, [url]);

    return (
        <div className="min-h-screen bg-slate-50/70 text-slate-900 flex flex-col lg:flex-row">
            {/* Desktop & Laptop Sidebar (lg+) */}
            <aside
                className={cn(
                    'hidden lg:block shrink-0 border-r bg-card transition-all duration-200 sticky top-0 h-screen z-30',
                    collapsed ? 'w-[76px]' : 'w-64'
                )}
            >
                <SidebarContent
                    collapsed={collapsed}
                    onToggleCollapse={() => setCollapsed((prev) => !prev)}
                    showCollapseButton
                />
            </aside>

            {/* Main Content Shell */}
            <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
                {/* Responsive Topbar (Mobile, Tablet, & Desktop Header) */}
                <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-white/95 px-4 backdrop-blur sm:px-6">
                    <div className="flex min-w-0 items-center gap-3">
                        {/* Mobile & Tablet Drawer Trigger (< lg) */}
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
                            <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                                {title || 'emoneyku'}
                            </h1>
                            {subtitle && (
                                <p className="hidden truncate text-xs text-muted-foreground sm:block">
                                    {subtitle}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3">
                        <div className="hidden md:flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>Rust Ledger + TiDB Lock</span>
                        </div>

                        {actions}

                        {user && (
                            <div className="hidden sm:flex lg:hidden items-center gap-2 pl-1">
                                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-800">
                                    {user.name?.slice(0, 2).toUpperCase() || 'EM'}
                                </div>
                            </div>
                        )}
                    </div>
                </header>

                {/* Page Body */}
                <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 p-4 sm:p-6">
                    {flash.success && (
                        <Alert variant="success">
                            <CheckCircle2 className="h-4 w-4" />
                            <AlertDescription>{flash.success}</AlertDescription>
                        </Alert>
                    )}

                    {flash.error && (
                        <Alert variant="destructive">
                            <AlertCircle className="h-4 w-4" />
                            <AlertDescription>{flash.error}</AlertDescription>
                        </Alert>
                    )}

                    {children}
                </main>
            </div>

            {/* Mobile & Tablet Bottom Quick Navigation (< lg) */}
            <nav
                aria-label="Navigasi cepat mobile"
                className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t bg-white/95 px-2 py-1.5 backdrop-blur lg:hidden"
            >
                {NAV_ITEMS.slice(0, 2).map((item) => {
                    const Icon = item.icon;
                    const active = url === item.match || url.startsWith(`${item.match}?`);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium',
                                active ? 'text-emerald-700' : 'text-slate-500'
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
                    className="flex -mt-4 h-11 w-11 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg ring-4 ring-white"
                    title="Catat Keluar Masuk"
                >
                    <Plus className="h-5 w-5" />
                </Link>

                {NAV_ITEMS.slice(3, 5).map((item) => {
                    const Icon = item.icon;
                    const active = url === item.match || url.startsWith(`${item.match}?`);
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={cn(
                                'flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-medium',
                                active ? 'text-emerald-700' : 'text-slate-500'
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
