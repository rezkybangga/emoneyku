import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import {
    Building2,
    CreditCard,
    Landmark,
    Loader2,
    Pencil,
    Plus,
    Smartphone,
    Trash2,
    TrendingUp,
    Wallet,
} from 'lucide-react';
import AppLayout from '@/layouts/AppLayout';
import { MoneyText } from '@/components/MoneyText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ACCOUNT_TYPE_LABELS, COLOR_SWATCHES, cn } from '@/lib/utils';

const ACCOUNT_ICONS = {
    bank: Landmark,
    ewallet: Smartphone,
    cash: Wallet,
    card: CreditCard,
    investment: TrendingUp,
};

const COLOR_OPTIONS = [
    { value: 'emerald', label: 'Emerald' },
    { value: 'sky', label: 'Biru Langit' },
    { value: 'indigo', label: 'Indigo' },
    { value: 'teal', label: 'Teal' },
    { value: 'amber', label: 'Amber' },
    { value: 'violet', label: 'Violet' },
    { value: 'rose', label: 'Rose' },
    { value: 'slate', label: 'Slate' },
];

export default function AccountsIndex({ accounts = [], totalBalance = 0, activeCount = 0 }) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingAccount, setEditingAccount] = useState(null);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        name: '',
        type: 'bank',
        institution: '',
        account_number: '',
        initial_balance: '0',
        is_active: true,
        color: 'emerald',
    });

    const openCreate = () => {
        setEditingAccount(null);
        clearErrors();
        setData({
            name: '',
            type: 'bank',
            institution: '',
            account_number: '',
            initial_balance: '0',
            is_active: true,
            color: 'emerald',
        });
        setDialogOpen(true);
    };

    const openEdit = (acc) => {
        setEditingAccount(acc);
        clearErrors();
        setData({
            name: acc.name,
            type: acc.type,
            institution: acc.institution || '',
            account_number: acc.account_number || '',
            initial_balance: '0',
            is_active: Boolean(acc.is_active),
            color: acc.color || 'emerald',
        });
        setDialogOpen(true);
    };

    const submit = (e) => {
        e.preventDefault();
        if (editingAccount) {
            put(`/accounts/${editingAccount.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDialogOpen(false);
                    reset();
                },
            });
        } else {
            post('/accounts', {
                preserveScroll: true,
                onSuccess: () => {
                    setDialogOpen(false);
                    reset();
                },
            });
        }
    };

    const handleDelete = (acc) => {
        if (!window.confirm(`Hapus rekening "${acc.name}"?`)) return;
        router.delete(`/accounts/${acc.id}`, { preserveScroll: true });
    };

    return (
        <AppLayout
            title="Saldo & Rekening"
            subtitle="Masukkan rekening bank, e-wallet, atau tunai dan pantau saldo real-time"
            actions={
                <Button size="sm" onClick={openCreate}>
                    <Plus className="h-4 w-4" />
                    <span>Tambah Rekening</span>
                </Button>
            }
        >
            <Head title="Saldo & Rekening" />

            {/* Summary Banner */}
            <Card className="border-emerald-200/80 bg-gradient-to-r from-emerald-600 to-teal-700 text-white">
                <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-sm font-medium text-emerald-100">
                            Total Saldo Seluruh Rekening Aktif ({activeCount} rekening)
                        </p>
                        <p className="mt-1 text-3xl font-bold text-white sm:text-4xl">
                            <MoneyText amount={totalBalance} />
                        </p>
                    </div>
                    <Button
                        variant="secondary"
                        className="bg-white text-emerald-800 hover:bg-emerald-50 self-start sm:self-auto"
                        onClick={openCreate}
                    >
                        <Plus className="h-4 w-4" />
                        <span>Masukkan Rekening Baru</span>
                    </Button>
                </CardContent>
            </Card>

            {/* Accounts Grid */}
            {accounts.length === 0 ? (
                <Card>
                    <CardContent className="p-10 text-center space-y-3">
                        <Building2 className="mx-auto h-10 w-10 text-muted-foreground" />
                        <div className="space-y-1">
                            <p className="font-semibold">Belum ada rekening terdaftar</p>
                            <p className="text-sm text-muted-foreground">
                                Tambahkan rekening bank, dompet digital (GoPay/OVO/Dana), atau kas tunai pertama Anda.
                            </p>
                        </div>
                        <Button onClick={openCreate}>
                            <Plus className="h-4 w-4" /> Tambah Rekening Pertama
                        </Button>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {accounts.map((acc) => {
                        const Icon = ACCOUNT_ICONS[acc.type] || Wallet;
                        const swatch = COLOR_SWATCHES[acc.color] || COLOR_SWATCHES.emerald;

                        return (
                            <Card
                                key={acc.id}
                                className={cn(
                                    'relative overflow-hidden transition-shadow hover:shadow-md',
                                    !acc.is_active && 'opacity-65 bg-slate-50'
                                )}
                            >
                                <div className={cn('h-1.5 w-full', swatch.bg)} />
                                <CardHeader className="pb-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={cn('rounded-xl border p-2.5 shrink-0', swatch.soft)}>
                                                <Icon className="h-5 w-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <CardTitle className="truncate text-base">{acc.name}</CardTitle>
                                                <CardDescription className="truncate">
                                                    {ACCOUNT_TYPE_LABELS[acc.type] || acc.type}
                                                    {acc.institution ? ` • ${acc.institution}` : ''}
                                                </CardDescription>
                                            </div>
                                        </div>
                                        <Badge variant={acc.is_active ? 'success' : 'secondary'}>
                                            {acc.is_active ? 'Aktif' : 'Nonaktif'}
                                        </Badge>
                                    </div>
                                </CardHeader>

                                <CardContent className="space-y-4">
                                    <div>
                                        <p className="text-xs text-muted-foreground">Saldo Tersedia</p>
                                        <p className="mt-0.5 text-2xl font-bold text-slate-900">
                                            <MoneyText amount={acc.balance} />
                                        </p>
                                        {acc.account_number && (
                                            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                                                No. Rek: {acc.account_number}
                                            </p>
                                        )}
                                    </div>

                                    <div className="flex items-center justify-end gap-2 border-t pt-3">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => openEdit(acc)}
                                        >
                                            <Pencil className="h-3.5 w-3.5" /> Edit
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                            onClick={() => handleDelete(acc)}
                                        >
                                            <Trash2 className="h-3.5 w-3.5" /> Hapus
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}

            {/* Create / Edit Account Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle>
                            {editingAccount ? `Edit Rekening: ${editingAccount.name}` : 'Masukkan Rekening Baru'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingAccount
                                ? 'Ubah informasi rekening. Saldo hanya berubah melalui transaksi ledger.'
                                : 'Saldo awal akan dicatat oleh Rust Ledger Engine sebagai opening balance.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="acc-name">Nama Rekening</Label>
                            <Input
                                id="acc-name"
                                placeholder="Contoh: BCA Utama, GoPay, Dompet Tunai"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                required
                            />
                            {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Jenis Rekening</Label>
                                <Select value={data.type} onValueChange={(v) => setData('type', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="bank">Bank</SelectItem>
                                        <SelectItem value="ewallet">E-Wallet</SelectItem>
                                        <SelectItem value="cash">Tunai</SelectItem>
                                        <SelectItem value="card">Kartu</SelectItem>
                                        <SelectItem value="investment">Investasi</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Warna Kartu</Label>
                                <Select value={data.color} onValueChange={(v) => setData('color', v)}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {COLOR_OPTIONS.map((c) => (
                                            <SelectItem key={c.value} value={c.value}>
                                                {c.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="acc-inst">Bank / Penyedia (Opsional)</Label>
                                <Input
                                    id="acc-inst"
                                    placeholder="Contoh: BCA, Mandiri, GoPay"
                                    value={data.institution}
                                    onChange={(e) => setData('institution', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label htmlFor="acc-num">Nomor Rekening / HP (Opsional)</Label>
                                <Input
                                    id="acc-num"
                                    className="tabular-nums"
                                    placeholder="Contoh: 8830-1122-90"
                                    value={data.account_number}
                                    onChange={(e) => setData('account_number', e.target.value)}
                                />
                            </div>
                        </div>

                        {!editingAccount ? (
                            <div className="space-y-1.5">
                                <Label htmlFor="acc-bal">Saldo Awal (Rp)</Label>
                                <Input
                                    id="acc-bal"
                                    type="number"
                                    min="0"
                                    step="1"
                                    className="tabular-nums font-semibold"
                                    value={data.initial_balance}
                                    onChange={(e) => setData('initial_balance', e.target.value)}
                                />
                                {errors.initial_balance && (
                                    <p className="text-xs text-rose-600">{errors.initial_balance}</p>
                                )}
                            </div>
                        ) : (
                            <div className="flex items-center justify-between rounded-lg border p-3">
                                <div>
                                    <p className="text-sm font-medium">Status Rekening</p>
                                    <p className="text-xs text-muted-foreground">
                                        Rekening nonaktif tidak dapat menerima transaksi baru.
                                    </p>
                                </div>
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                                    checked={data.is_active}
                                    onChange={(e) => setData('is_active', e.target.checked)}
                                />
                            </div>
                        )}

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                                <span>{editingAccount ? 'Simpan Perubahan' : 'Tambah Rekening'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
