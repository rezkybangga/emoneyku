'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Loader2,
  Pencil,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { MoneyText } from '@/components/MoneyText';
import { ReceiptPreviewModal } from '@/components/ReceiptPreviewModal';
import { TransactionFormModal } from '@/components/TransactionFormModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TX_TYPE_LABELS, cn, formatDateID } from '@/lib/utils';

export default function TransactionsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});

  const [type, setType] = useState('all');
  const [accountId, setAccountId] = useState('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [defaultType, setDefaultType] = useState('expense');
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [previewTx, setPreviewTx] = useState(null);

  const fetchData = useCallback(
    async (nextType = type, nextAcc = accountId, nextSearch = search) => {
      setLoading(true);
      try {
        const [meRes, txRes] = await Promise.all([
          fetch('/api/auth/me', { cache: 'no-store' }),
          fetch(
            `/api/transactions?type=${encodeURIComponent(nextType)}&account_id=${encodeURIComponent(nextAcc)}&search=${encodeURIComponent(nextSearch)}`,
            { cache: 'no-store' }
          ),
        ]);
        if (meRes.status === 401 || txRes.status === 401) {
          router.push('/login');
          return;
        }
        const meJson = await meRes.json();
        const txJson = await txRes.json();
        setUser(meJson.user);
        setTransactions(txJson.transactions || []);
        setAccounts(txJson.accounts || []);
        setCategories(txJson.categories || []);
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    fetchData('all', 'all', '');
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchData(type, accountId, search);
  };

  const openCreateModal = (txType) => {
    setEditingTransaction(null);
    setDefaultType(txType);
    setModalOpen(true);
  };

  const openEditModal = (tx) => {
    setEditingTransaction(tx);
    setDefaultType(tx.type || 'expense');
    setModalOpen(true);
  };

  const handleReverse = async (tx) => {
    if (!window.confirm(`Batalkan (reversal) transaksi "${tx.description}"? Saldo rekening akan dikembalikan.`)) {
      return;
    }
    const res = await fetch(`/api/transactions/${tx.id}/reverse`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) {
      setFlash({ error: data.message || 'Gagal membatalkan transaksi.' });
      return;
    }
    setFlash({ success: data.message });
    await fetchData(type, accountId, search);
  };

  const handleDelete = async (tx) => {
    if (!window.confirm(`Hapus permanen transaksi "${tx.description}"? Saldo rekening akan otomatis disesuaikan.`)) {
      return;
    }
    const res = await fetch(`/api/transactions/${tx.id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setFlash({ error: data.message || 'Gagal menghapus transaksi.' });
      return;
    }
    setFlash({ success: data.message });
    await fetchData(type, accountId, search);
  };

  if (loading && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  return (
    <AppLayout
      user={user}
      flash={flash}
      title="Catat Keluar Masuk"
      subtitle="Tambah, edit, hapus, atau batalkan mutasi saldo secara atomik dengan TiDB row-level locking"
    >
      <Card>
        <CardContent className="pt-5 sm:pt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b">
            <div>
              <p className="text-sm font-semibold text-foreground">Input Transaksi Cepat</p>
              <p className="text-xs text-muted-foreground">
                Catat pemasukan, pengeluaran, atau transfer antar rekening.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => openCreateModal('income')}>
                <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Masuk</span>
              </Button>
              <Button size="sm" onClick={() => openCreateModal('expense')}>
                <Plus className="h-4 w-4" />
                <span>Catat Transaksi</span>
              </Button>
            </div>
          </div>

          <form onSubmit={handleFilter} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Cari keterangan..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue placeholder="Semua Tipe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Tipe</SelectItem>
                <SelectItem value="income">Pemasukan</SelectItem>
                <SelectItem value="expense">Pengeluaran</SelectItem>
                <SelectItem value="transfer">Transfer</SelectItem>
                <SelectItem value="opening_balance">Saldo Awal</SelectItem>
                <SelectItem value="reversal">Reversal</SelectItem>
              </SelectContent>
            </Select>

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

            <div className="flex gap-2">
              <Button type="submit" variant="secondary" className="flex-1">
                Filter
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setType('all');
                  setAccountId('all');
                  setSearch('');
                  fetchData('all', 'all', '');
                }}
              >
                Reset
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Riwayat Mutasi Keuangan</CardTitle>
          <CardDescription>Menampilkan 100 transaksi terbaru yang tercatat di TiDB Cloud</CardDescription>
        </CardHeader>
        <CardContent className="p-0 sm:p-6 sm:pt-0">
          {transactions.length === 0 ? (
            <div className="m-5 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              Belum ada transaksi sesuai filter.
            </div>
          ) : (
            <>
              {/* Mobile Card View (< md) */}
              <div className="divide-y md:hidden">
                {transactions.map((tx) => {
                  const isIncome = tx.type === 'income' || tx.type === 'opening_balance';
                  const isTransfer = tx.type === 'transfer';
                  const isReversed = tx.status === 'reversed';
                  const canEdit = tx.status === 'posted' && ['income', 'expense', 'transfer'].includes(tx.type);
                  const canReverse = tx.status === 'posted' && tx.type !== 'reversal';

                  return (
                    <div key={tx.id} className={cn('space-y-2.5 p-4', isReversed && 'opacity-55')}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className={cn('font-semibold text-sm truncate', isReversed && 'line-through')}>
                            {tx.description}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateID(tx.transaction_date)} • {tx.account_name}
                            {tx.to_account_name ? ` → ${tx.to_account_name}` : ''}
                          </p>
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
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={isIncome ? 'success' : isTransfer ? 'secondary' : 'destructive'}>
                            {TX_TYPE_LABELS[tx.type] || tx.type}
                          </Badge>
                          {tx.category_name && <Badge variant="outline">{tx.category_name}</Badge>}
                          {tx.has_receipt && (
                            <button
                              type="button"
                              onClick={() => setPreviewTx(tx)}
                              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                            >
                              <Receipt className="h-3 w-3" /> Struk
                            </button>
                          )}
                          {isReversed && <Badge variant="warning">Dibatalkan</Badge>}
                        </div>
                        <div className="flex items-center gap-1">
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-foreground"
                              onClick={() => openEditModal(tx)}
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                          )}
                          {canReverse && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 px-2 text-xs text-amber-700 dark:text-amber-400"
                              onClick={() => handleReverse(tx)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-xs text-rose-600 dark:text-rose-400"
                            onClick={() => handleDelete(tx)}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop & Tablet Table View (md+) */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Tanggal</TableHead>
                      <TableHead>Keterangan</TableHead>
                      <TableHead>Rekening</TableHead>
                      <TableHead>Kategori / Tipe</TableHead>
                      <TableHead className="text-right">Nominal</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((tx) => {
                      const isIncome = tx.type === 'income' || tx.type === 'opening_balance';
                      const isTransfer = tx.type === 'transfer';
                      const isReversed = tx.status === 'reversed';
                      const canEdit = tx.status === 'posted' && ['income', 'expense', 'transfer'].includes(tx.type);
                      const canReverse = tx.status === 'posted' && tx.type !== 'reversal';

                      return (
                        <TableRow key={tx.id} className={cn(isReversed && 'opacity-55')}>
                          <TableCell className="whitespace-nowrap tabular-nums text-xs text-muted-foreground">
                            {formatDateID(tx.transaction_date)}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2.5">
                              <div
                                className={cn(
                                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                                  isIncome
                                    ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                                    : isTransfer
                                      ? 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400'
                                      : 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                                )}
                              >
                                {isIncome ? <ArrowDownLeft className="h-4 w-4" /> : isTransfer ? <ArrowLeftRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                              </div>
                              <div>
                                <p className={cn('font-medium', isReversed && 'line-through')}>{tx.description}</p>
                                {tx.notes && <p className="text-xs text-muted-foreground">{tx.notes}</p>}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm">
                            {tx.account_name || '-'}
                            {tx.to_account_name ? ` → ${tx.to_account_name}` : ''}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={isIncome ? 'success' : isTransfer ? 'secondary' : 'destructive'}>
                                {TX_TYPE_LABELS[tx.type] || tx.type}
                              </Badge>
                              {tx.category_name && <Badge variant="outline">{tx.category_name}</Badge>}
                              {tx.has_receipt && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewTx(tx)}
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60"
                                >
                                  <Receipt className="h-3 w-3" /> Struk
                                </button>
                              )}
                              {isReversed && <Badge variant="warning">Dibatalkan</Badge>}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <MoneyText
                              amount={tx.type === 'expense' ? -tx.amount : tx.amount}
                              withSign={tx.type !== 'transfer' && tx.type !== 'reversal'}
                              className={cn(
                                'font-bold',
                                isIncome ? 'text-emerald-600 dark:text-emerald-400' : isTransfer ? 'text-sky-700 dark:text-sky-400' : 'text-rose-600 dark:text-rose-400'
                              )}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="inline-flex items-center justify-end gap-1">
                              {canEdit && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => openEditModal(tx)}
                                  title="Edit transaksi"
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {canReverse && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleReverse(tx)}
                                  title="Batalkan (reversal) transaksi"
                                  className="text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                                >
                                  <RotateCcw className="h-4 w-4" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleDelete(tx)}
                                title="Hapus transaksi"
                                className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <TransactionFormModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={accounts}
        categories={categories}
        defaultType={defaultType}
        editingTransaction={editingTransaction}
        onSuccess={async (msg) => {
          setFlash({ success: msg });
          await fetchData(type, accountId, search);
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
