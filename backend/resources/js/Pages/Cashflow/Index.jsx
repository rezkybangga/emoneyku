import { useState } from 'react';
import { Head, router } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    Calendar,
    Filter,
    PiggyBank,
    TrendingUp,
} from 'lucide-react';
import AppLayout from '@/layouts/AppLayout';
import { MoneyText } from '@/components/MoneyText';
import { CashflowChart } from '@/components/CashflowChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { COLOR_SWATCHES, cn } from '@/lib/utils';

export default function CashflowIndex({
    filters = {},
    accounts = [],
    totalBalance = 0,
    summary = {},
    dailySeries = [],
    categoryBreakdown = [],
}) {
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [accountId, setAccountId] = useState(filters.account_id || 'all');

    const applyFilter = (nextStart = startDate, nextEnd = endDate, nextAcc = accountId) => {
        router.get(
            '/cashflow',
            {
                start_date: nextStart,
                end_date: nextEnd,
                account_id: nextAcc,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const setPreset = (preset) => {
        const now = new Date();
        let s;
        let e;
        if (preset === 'this_month') {
            s = new Date(now.getFullYear(), now.getMonth(), 1);
            e = new Date(now.getFullYear(), now.getMonth() + 1, 0);
        } else if (preset === 'last_month') {
            s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
            e = new Date(now.getFullYear(), now.getMonth(), 0);
        } else {
            e = now;
            s = new Date(now);
            s.setDate(now.getDate() - 6);
        }
        const fmt = (d) => d.toISOString().slice(0, 10);
        const startStr = fmt(s);
        const endStr = fmt(e);
        setStartDate(startStr);
        setEndDate(endStr);
        applyFilter(startStr, endStr, accountId);
    };

    const expenseCategories = categoryBreakdown.filter((c) => c.type === 'expense');
    const incomeCategories = categoryBreakdown.filter((c) => c.type === 'income');

    const totalExpense = Math.max(1, Number(summary.total_expense || 0));
    const totalIncome = Math.max(1, Number(summary.total_income || 0));
    const netCashflow = Number(summary.net_cashflow || 0);

    return (
        <AppLayout
            title="Atur Arus Kas"
            subtitle="Pantau komposisi pemasukan, pengeluaran, dan rasio tabungan per periode"
        >
            <Head title="Atur Arus Kas" />

            {/* Filter Bar */}
            <Card>
                <CardContent className="pt-5 sm:pt-6">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:flex-1">
                            <div className="space-y-1.5">
                                <Label htmlFor="cf-start">Dari Tanggal</Label>
                                <Input
                                    id="cf-start"
                                    type="date"
                                    className="tabular-nums"
                                    value={startDate}
                                    onChange={(e) => setStartDate(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="cf-end">Sampai Tanggal</Label>
                                <Input
                                    id="cf-end"
                                    type="date"
                                    className="tabular-nums"
                                    value={endDate}
                                    onChange={(e) => setEndDate(e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Filter Rekening</Label>
                                <Select value={accountId} onValueChange={setAccountId}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Semua Rekening" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">Semua Rekening</SelectItem>
                                        {accounts.map((acc) => (
                                            <SelectItem key={acc.id} value={String(acc.id)}>
                                                {acc.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setPreset('7d')}>
                                <Calendar className="h-3.5 w-3.5" /> 7 Hari
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => setPreset('this_month')}>
                                Bulan Ini
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => setPreset('last_month')}>
                                Bulan Lalu
                            </Button>
                            <Button type="button" size="sm" onClick={() => applyFilter()}>
                                <Filter className="h-3.5 w-3.5" /> Terapkan
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* KPI Summary */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card>
                    <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                            <CardDescription>Total Pemasukan</CardDescription>
                            <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                        </div>
                        <CardTitle className="text-xl sm:text-2xl font-bold text-emerald-700">
                            <MoneyText amount={summary.total_income || 0} />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-1 text-xs text-muted-foreground">
                        {incomeCategories.length} kategori pemasukan aktif
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                            <CardDescription>Total Pengeluaran</CardDescription>
                            <ArrowUpRight className="h-4 w-4 text-rose-600" />
                        </div>
                        <CardTitle className="text-xl sm:text-2xl font-bold text-rose-600">
                            <MoneyText amount={summary.total_expense || 0} />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-1 text-xs text-muted-foreground">
                        {expenseCategories.length} kategori pengeluaran terpakai
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                            <CardDescription>Arus Kas Bersih (Net)</CardDescription>
                            <TrendingUp className="h-4 w-4 text-sky-600" />
                        </div>
                        <CardTitle
                            className={cn(
                                'text-xl sm:text-2xl font-bold',
                                netCashflow >= 0 ? 'text-slate-900' : 'text-rose-600'
                            )}
                        >
                            <MoneyText amount={netCashflow} withSign />
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-1 text-xs text-muted-foreground">
                        Total saldo saat ini: <MoneyText amount={totalBalance} className="font-semibold text-slate-800" />
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                            <CardDescription>Rasio Tabungan & Transfer</CardDescription>
                            <PiggyBank className="h-4 w-4 text-emerald-600" />
                        </div>
                        <CardTitle className="text-xl sm:text-2xl font-bold tabular-nums">
                            {summary.savings_rate ?? 0}%
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="pt-1 text-xs text-muted-foreground flex items-center gap-1.5">
                        <ArrowLeftRight className="h-3.5 w-3.5 text-sky-600" />
                        <span>Volume transfer:</span>
                        <MoneyText amount={summary.transfer_volume || 0} className="font-semibold text-slate-800" />
                    </CardContent>
                </Card>
            </div>

            {/* Chart */}
            <Card>
                <CardHeader>
                    <CardTitle>Grafik Arus Kas Harian</CardTitle>
                    <CardDescription>
                        Pergerakan uang masuk & keluar ({summary.transaction_count || 0} transaksi terposting)
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <CashflowChart data={dailySeries} />
                </CardContent>
            </Card>

            {/* Category Breakdown */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle>Alokasi Pengeluaran per Kategori</CardTitle>
                            <Badge variant="destructive">Pengeluaran</Badge>
                        </div>
                        <CardDescription>Proporsi biaya berdasarkan kategori terpilih</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {expenseCategories.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Tidak ada pengeluaran pada periode ini.</p>
                        ) : (
                            expenseCategories.map((item) => {
                                const pct = Math.min(100, Math.round((item.total_amount / totalExpense) * 100));
                                const swatch = COLOR_SWATCHES[item.color] || COLOR_SWATCHES.rose;
                                return (
                                    <div key={`exp-${item.category_id}`} className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2 text-sm">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', swatch.dot)} />
                                                <span className="truncate font-medium">{item.category_name}</span>
                                                <span className="text-xs text-muted-foreground">({item.total_count}x)</span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <MoneyText amount={item.total_amount} className="font-semibold" />
                                                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                                                    {pct}%
                                                </span>
                                            </div>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div className={cn('h-full rounded-full', swatch.bg)} style={{ width: `${pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <CardTitle>Sumber Pemasukan per Kategori</CardTitle>
                            <Badge variant="success">Pemasukan</Badge>
                        </div>
                        <CardDescription>Kontribusi sumber dana masuk pada periode ini</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {incomeCategories.length === 0 ? (
                            <p className="text-sm text-muted-foreground">Tidak ada pemasukan pada periode ini.</p>
                        ) : (
                            incomeCategories.map((item) => {
                                const pct = Math.min(100, Math.round((item.total_amount / totalIncome) * 100));
                                const swatch = COLOR_SWATCHES[item.color] || COLOR_SWATCHES.emerald;
                                return (
                                    <div key={`inc-${item.category_id}`} className="space-y-1.5">
                                        <div className="flex items-center justify-between gap-2 text-sm">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', swatch.dot)} />
                                                <span className="truncate font-medium">{item.category_name}</span>
                                                <span className="text-xs text-muted-foreground">({item.total_count}x)</span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <MoneyText amount={item.total_amount} className="font-semibold text-emerald-700" />
                                                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">
                                                    {pct}%
                                                </span>
                                            </div>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div className={cn('h-full rounded-full', swatch.bg)} style={{ width: `${pct}%` }} />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
