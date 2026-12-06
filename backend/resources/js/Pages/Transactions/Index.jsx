import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    Plus,
    RotateCcw,
    Search,
} from 'lucide-react';
import AppLayout from '@/layouts/AppLayout';
import { MoneyText } from '@/components/MoneyText';
import { TransactionFormModal } from '@/components/TransactionFormModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { TX_TYPE_LABELS, cn, formatDateID } from '@/lib/utils';

export default function TransactionsIndex({
    transactions = { data: [], links: [] },
    accounts = [],
    categories = [],
    filters = {},
}) {
    const [modalOpen, setModalOpen] = useState(false);
    const [defaultType, setDefaultType] = useState('expense');

    const [type, setType] = useState(filters.type || 'all');
    const [accountId, setAccountId] = useState(filters.account_id || 'all');
    const [search, setSearch] = useState(filters.search || '');

    const applyFilter = (e) => {
        if (e) e.preventDefault();
        router.get(
            '/transactions',
            {
                type,
                account_id: accountId,
                search,
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const openModal = (txType) => {
        setDefaultType(txType);
        setModalOpen(true);
    };

    const handleReverse = (tx) => {
        if (!window.confirm(`Batalkan (reversal) transaksi "${tx.description}"? Saldo rekening akan dikembalikan.`)) {
            return;
        }
        router.post(`/transactions/${tx.id}/reverse`, {}, { preserveScroll: true });
    };

    const rows = transactions.data || [];

    return (
        <AppLayout
            title="Catat Keluar Masuk"
            subtitle="Semua mutasi saldo dieksekusi atomik dengan TiDB Cloud row-level locking"
            actions={
                <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="hidden sm:inline-flex" onClick={() => openModal('income')}>
                        <ArrowDownLeft className="h-4 w-4 text-emerald-600" />
                        <span>Masuk</span>
                    </Button>
                    <Button size="sm" onClick={() => openModal('expense')}>
                        <Plus className="h-4 w-4" />
                        <span>Catat Transaksi</span>
                    </Button>
                </div>
            }
        >
            <Head title="Catat Keluar Masuk" />

            {/* Filters */}
            <Card>
                <CardContent className="pt-5 sm:pt-6">
                    <form onSubmit={applyFilter} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                                    router.get('/transactions');
                                }}
                            >
                                Reset
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            {/* Transactions List */}
            <Card>
                <CardHeader>
                    <CardTitle>Riwayat Mutasi Keuangan</CardTitle>
                    <CardDescription>
                        Menampilkan transaksi terbaru yang tercatat pada Rust Ledger Engine
                    </CardDescription>
                </CardHeader>
                <CardContent className="p-0 sm:p-6 sm:pt-0">
                    {rows.length === 0 ? (
                        <div className="m-5 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                            Belum ada transaksi sesuai filter.
                        </div>
                    ) : (
                        <>
                            {/* Mobile Card List (< md) */}
                            <div className="divide-y md:hidden">
                                {rows.map((tx) => {
                                    const isIncome = tx.type === 'income' || tx.type === 'opening_balance';
                                    const isTransfer = tx.type === 'transfer';
                                    const isReversed = tx.status === 'reversed';
                                    const canReverse = tx.status === 'posted' && tx.type !== 'reversal';

                                    return (
                                        <div key={tx.id} className={cn('space-y-2 p-4', isReversed && 'opacity-55')}>
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="min-w-0">
                                                    <p className={cn('font-semibold text-sm truncate', isReversed && 'line-through')}>
                                                        {tx.description}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {formatDateID(tx.transaction_date)} • {tx.account?.name}
                                                        {tx.to_account ? ` → ${tx.to_account.name}` : ''}
                                                    </p>
                                                </div>
                                                <MoneyText
                                                    amount={tx.type === 'expense' ? -tx.amount : tx.amount}
                                                    withSign={tx.type !== 'transfer' && tx.type !== 'reversal'}
                                                    className={cn(
                                                        'text-sm font-bold shrink-0',
                                                        isIncome ? 'text-emerald-600' : isTransfer ? 'text-sky-700' : 'text-rose-600'
                                                    )}
                                                />
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant={isIncome ? 'success' : isTransfer ? 'secondary' : 'destructive'}>
                                                        {TX_TYPE_LABELS[tx.type] || tx.type}
                                                    </Badge>
                                                    {tx.category && <Badge variant="outline">{tx.category.name}</Badge>}
                                                    {isReversed && <Badge variant="warning">Dibatalkan</Badge>}
                                                </div>
                                                {canReverse && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        className="h-7 px-2 text-xs text-slate-600"
                                                        onClick={() => handleReverse(tx)}
                                                    >
                                                        <RotateCcw className="h-3.5 w-3.5" /> Batalkan
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Tablet & Desktop Table (md+) */}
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
                                        {rows.map((tx) => {
                                            const isIncome = tx.type === 'income' || tx.type === 'opening_balance';
                                            const isTransfer = tx.type === 'transfer';
                                            const isReversed = tx.status === 'reversed';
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
                                                                        ? 'bg-emerald-50 text-emerald-600'
                                                                        : isTransfer
                                                                          ? 'bg-sky-50 text-sky-600'
                                                                          : 'bg-rose-50 text-rose-600'
                                                                )}
                                                            >
                                                                {isIncome ? (
                                                                    <ArrowDownLeft className="h-4 w-4" />
                                                                ) : isTransfer ? (
                                                                    <ArrowLeftRight className="h-4 w-4" />
                                                                ) : (
                                                                    <ArrowUpRight className="h-4 w-4" />
                                                                )}
                                                            </div>
                                                            <div>
                                                                <p className={cn('font-medium', isReversed && 'line-through')}>
                                                                    {tx.description}
                                                                </p>
                                                                {tx.notes && (
                                                                    <p className="text-xs text-muted-foreground">{tx.notes}</p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-sm">
                                                        {tx.account?.name || '-'}
                                                        {tx.to_account ? ` → ${tx.to_account.name}` : ''}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <Badge
                                                                variant={
                                                                    isIncome
                                                                        ? 'success'
                                                                        : isTransfer
                                                                          ? 'secondary'
                                                                          : 'destructive'
                                                                }
                                                            >
                                                                {TX_TYPE_LABELS[tx.type] || tx.type}
                                                            </Badge>
                                                            {tx.category && (
                                                                <Badge variant="outline">{tx.category.name}</Badge>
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
                                                                isIncome
                                                                    ? 'text-emerald-600'
                                                                    : isTransfer
                                                                      ? 'text-sky-700'
                                                                      : 'text-rose-600'
                                                            )}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {canReverse && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleReverse(tx)}
                                                                title="Batalkan transaksi secara atomik"
                                                            >
                                                                <RotateCcw className="h-4 w-4" />
                                                                <span className="sr-only">Batalkan</span>
                                                            </Button>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </div>
                        </>
                    )}

                    {/* Pagination */}
                    {transactions.links && transactions.links.length > 3 && (
                        <div className="flex flex-wrap items-center justify-end gap-1.5 border-t p-4 sm:px-0 sm:pt-4">
                            {transactions.links.map((link, idx) => (
                                <Button
                                    key={idx}
                                    variant={link.active ? 'default' : 'outline'}
                                    size="sm"
                                    disabled={!link.url}
                                    asChild={Boolean(link.url)}
                                >
                                    {link.url ? (
                                        <Link href={link.url} dangerouslySetInnerHTML={{ __html: link.label }} />
                                    ) : (
                                        <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                    )}
                                </Button>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>

            <TransactionFormModal
                open={modalOpen}
                onOpenChange={setModalOpen}
                accounts={accounts}
                categories={categories}
                defaultType={defaultType}
            />
        </AppLayout>
    );
}
