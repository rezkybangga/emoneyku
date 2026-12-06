'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  Loader2,
  Plus,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { MoneyText } from '@/components/MoneyText';
import { CashflowChart } from '@/components/CashflowChart';
import { ReceiptPreviewModal } from '@/components/ReceiptPreviewModal';
import { TransactionFormModal } from '@/components/TransactionFormModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ACCOUNT_TYPE_LABELS, COLOR_SWATCHES, TX_TYPE_LABELS, cn, formatDateID } from '@/lib/utils';

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});
  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txDefaultType, setTxDefaultType] = useState('expense');
  const [previewTx, setPreviewTx] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/dashboard', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const json = await res.json();
      setData(json);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openQuickTx = (type) => {
    setTxDefaultType(type);
    setTxModalOpen(true);
  };

  if (loading || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  const {
    user,
    targetUser,
    isActingAs,
    settings,
    totalBalance = 0,
    accounts = [],
    categories = [],
    cashflowSummary = {},
    dailySeries = [],
    recentTransactions = [],
    currentMonthLabel = '',
  } = data;

  const netCashflow = Number(cashflowSummary.net_cashflow || 0);

  return (
    <AppLayout
      user={user}
      targetUser={targetUser}
      isActingAs={isActingAs}
      settings={settings}
      flash={flash}
      title="Dasbor Keuangan"
      subtitle={`Ringkasan saldo dan arus kas • ${currentMonthLabel}`}
      actions={
        <Button size="sm" onClick={() => openQuickTx('expense')}>
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Catat Keluar / Masuk</span>
          <span className="sm:hidden">Catat</span>
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="border-emerald-200/80 bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-emerald-100 font-medium">Total Saldo Aktif</CardDescription>
              <Wallet className="h-5 w-5 text-emerald-100" />
            </div>
            <CardTitle className="text-2xl sm:text-3xl font-bold text-white">
              <MoneyText amount={totalBalance} />
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1">
            <div className="flex items-center justify-between text-xs text-emerald-100">
              <span>{accounts.filter((a) => a.is_active).length} rekening aktif</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2 py-0.5 font-medium text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-200" />
                TiDB Cloud
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Pemasukan Bulan Ini</CardDescription>
              <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/60 p-2 text-emerald-600 dark:text-emerald-400">
                <ArrowDownLeft className="h-4 w-4" />
              </div>
            </div>
            <CardTitle className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              <MoneyText amount={cashflowSummary.total_income || 0} />
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1">
            <p className="text-xs text-muted-foreground">Akumulasi dana masuk periode {currentMonthLabel}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Pengeluaran Bulan Ini</CardDescription>
              <div className="rounded-lg bg-rose-50 dark:bg-rose-950/60 p-2 text-rose-600 dark:text-rose-400">
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </div>
            <CardTitle className="text-xl sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
              <MoneyText amount={cashflowSummary.total_expense || 0} />
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1">
            <p className="text-xs text-muted-foreground">Total pengeluaran tercatat bulan berjalan</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Arus Kas Bersih</CardDescription>
              <div className="rounded-lg bg-sky-50 dark:bg-sky-950/60 p-2 text-sky-600 dark:text-sky-400">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <CardTitle className={cn('text-xl sm:text-2xl font-bold', netCashflow >= 0 ? 'text-foreground' : 'text-rose-600 dark:text-rose-400')}>
              <MoneyText amount={netCashflow} withSign />
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1">
            <p className="text-xs text-muted-foreground tabular-nums">
              Rasio simpanan: {cashflowSummary.savings_rate ?? 0}%
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Button
          variant="outline"
          className="h-auto flex-col gap-1.5 py-3 sm:flex-row sm:py-2.5 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
          onClick={() => openQuickTx('income')}
        >
          <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <span className="text-xs sm:text-sm font-semibold">Catat Pemasukan</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-1.5 py-3 sm:flex-row sm:py-2.5 border-rose-200 dark:border-rose-800 hover:bg-rose-50 dark:hover:bg-rose-950/50"
          onClick={() => openQuickTx('expense')}
        >
          <ArrowUpRight className="h-4 w-4 text-rose-600 dark:text-rose-400" />
          <span className="text-xs sm:text-sm font-semibold">Catat Pengeluaran</span>
        </Button>
        <Button
          variant="outline"
          className="h-auto flex-col gap-1.5 py-3 sm:flex-row sm:py-2.5 border-sky-200 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/50"
          onClick={() => openQuickTx('transfer')}
        >
          <ArrowLeftRight className="h-4 w-4 text-sky-600 dark:text-sky-400" />
          <span className="text-xs sm:text-sm font-semibold">Transfer Saldo</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-emerald-600" />
                Tren Arus Kas Harian
              </CardTitle>
              <CardDescription>Perbandingan pemasukan dan pengeluaran ({currentMonthLabel})</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/cashflow">
                Detail <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <CashflowChart data={dailySeries} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-emerald-600" />
                Rekening Saya
              </CardTitle>
              <CardDescription>Saldo real-time per dompet</CardDescription>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/accounts">Kelola</Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {accounts.length === 0 ? (
              <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                Belum ada rekening.{' '}
                <Link href="/accounts" className="font-semibold text-emerald-700 underline">
                  Tambah rekening
                </Link>
              </div>
            ) : (
              accounts.map((acc) => {
                const swatch = COLOR_SWATCHES[acc.color] || COLOR_SWATCHES.emerald;
                return (
                  <div
                    key={acc.id}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-xl border p-3 transition-colors',
                      !acc.is_active && 'opacity-55 bg-muted/40'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={cn('h-3 w-3 shrink-0 rounded-full', swatch.dot)} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-foreground">{acc.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {ACCOUNT_TYPE_LABELS[acc.type] || acc.type}
                          {acc.institution ? ` • ${acc.institution}` : ''}
                        </p>
                      </div>
                    </div>
                    <MoneyText amount={acc.balance} className="text-sm font-bold text-foreground shrink-0" />
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Transaksi Terbaru</CardTitle>
            <CardDescription>8 mutasi terakhir pada ledger Anda</CardDescription>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link href="/transactions">Lihat Semua</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentTransactions.length === 0 ? (
            <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              Belum ada transaksi tercatat. Klik tombol <strong>Catat Keluar / Masuk</strong> untuk memulai.
            </div>
          ) : (
            <div className="divide-y">
              {recentTransactions.map((tx) => {
                const isIncome = tx.type === 'income' || tx.type === 'opening_balance';
                const isTransfer = tx.type === 'transfer';
                const isReversed = tx.status === 'reversed';

                return (
                  <div
                    key={tx.id}
                    className={cn('flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0', isReversed && 'opacity-50')}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                          isIncome
                            ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                            : isTransfer
                              ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                              : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                        )}
                      >
                        {isIncome ? <ArrowDownLeft className="h-4 w-4" /> : isTransfer ? <ArrowLeftRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className={cn('truncate text-sm font-semibold', isReversed && 'line-through')}>
                            {tx.description}
                          </p>
                          {tx.has_receipt && (
                            <button
                              type="button"
                              onClick={() => setPreviewTx(tx)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 shrink-0"
                            >
                              <Receipt className="h-3 w-3" /> Struk
                            </button>
                          )}
                          {isReversed && <Badge variant="warning" className="text-[10px]">Dibatalkan</Badge>}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDateID(tx.transaction_date)} • {tx.account_name || '-'}
                          {tx.to_account_name ? ` → ${tx.to_account_name}` : ''}
                          {tx.category_name ? ` • ${tx.category_name}` : ` • ${TX_TYPE_LABELS[tx.type] || tx.type}`}
                        </p>
                      </div>
                    </div>

                    <MoneyText
                      amount={tx.type === 'expense' ? -tx.amount : tx.amount}
                      withSign={tx.type !== 'transfer' && tx.type !== 'reversal'}
                      className={cn(
                        'text-sm font-bold shrink-0',
                        isIncome ? 'text-emerald-600 dark:text-emerald-400' : isTransfer ? 'text-sky-700 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'
                      )}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionFormModal
        open={txModalOpen}
        onOpenChange={setTxModalOpen}
        accounts={accounts}
        categories={categories}
        defaultType={txDefaultType}
        onSuccess={async (msg) => {
          setFlash({ success: msg });
          await loadData();
        }}
      />

      <ReceiptPreviewModal
        transaction={previewTx}
        open={Boolean(previewTx)}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPreviewTx(null);
        }}
      />
    </AppLayout>
  );
}
