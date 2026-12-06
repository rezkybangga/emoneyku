import { useEffect } from 'react';
import { useForm } from '@inertiajs/react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Loader2 } from 'lucide-react';
import { cn, formatIDR } from '@/lib/utils';
import { Button } from '@/components/ui/button';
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
import { MoneyText } from '@/components/MoneyText';

export function TransactionFormModal({
    open,
    onOpenChange,
    accounts = [],
    categories = [],
    defaultType = 'expense',
}) {
    const activeAccounts = accounts.filter((a) => a.is_active);
    const today = new Date().toISOString().slice(0, 10);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        type: defaultType,
        account_id: activeAccounts[0]?.id ? String(activeAccounts[0].id) : '',
        to_account_id: activeAccounts[1]?.id ? String(activeAccounts[1].id) : '',
        category_id: '',
        amount: '',
        description: '',
        notes: '',
        transaction_date: today,
        idempotency_key: '',
    });

    const filteredCategories = categories.filter((c) => c.type === data.type);

    useEffect(() => {
        if (open) {
            clearErrors();
            const firstAcc = activeAccounts[0]?.id ? String(activeAccounts[0].id) : '';
            const secondAcc = activeAccounts[1]?.id ? String(activeAccounts[1].id) : '';
            const firstCat = categories.find((c) => c.type === defaultType)?.id;

            setData({
                type: defaultType,
                account_id: data.account_id || firstAcc,
                to_account_id: data.to_account_id || secondAcc,
                category_id: defaultType === 'transfer' ? '' : firstCat ? String(firstCat) : '',
                amount: '',
                description: '',
                notes: '',
                transaction_date: today,
                idempotency_key: crypto.randomUUID ? crypto.randomUUID() : `tx-${Date.now()}`,
            });
        }
    }, [open, defaultType]);

    const handleTypeChange = (newType) => {
        const matchingCat = categories.find((c) => c.type === newType);
        setData((prev) => ({
            ...prev,
            type: newType,
            category_id: newType === 'transfer' ? '' : matchingCat ? String(matchingCat.id) : '',
        }));
    };

    const selectedAccount = activeAccounts.find((a) => String(a.id) === String(data.account_id));

    const submit = (e) => {
        e.preventDefault();
        post('/transactions', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                onOpenChange(false);
            },
        });
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[520px]">
                <DialogHeader>
                    <DialogTitle>Catat Transaksi Keluar / Masuk</DialogTitle>
                    <DialogDescription>
                        Diproses secara atomik oleh Rust Ledger Engine dengan TiDB Cloud row-level locking.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-4">
                    {/* Type Switcher */}
                    <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
                        {[
                            { value: 'expense', label: 'Keluar', icon: ArrowUpRight, activeClass: 'bg-rose-600 text-white' },
                            { value: 'income', label: 'Masuk', icon: ArrowDownLeft, activeClass: 'bg-emerald-600 text-white' },
                            { value: 'transfer', label: 'Transfer', icon: ArrowLeftRight, activeClass: 'bg-sky-600 text-white' },
                        ].map((tab) => {
                            const Icon = tab.icon;
                            const isActive = data.type === tab.value;
                            return (
                                <button
                                    key={tab.value}
                                    type="button"
                                    onClick={() => handleTypeChange(tab.value)}
                                    className={cn(
                                        'flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs sm:text-sm font-semibold transition-all',
                                        isActive ? tab.activeClass : 'text-slate-600 hover:text-slate-900'
                                    )}
                                >
                                    <Icon className="h-4 w-4" />
                                    <span>{tab.label}</span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Account Selector */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label>
                                {data.type === 'transfer' ? 'Dari Rekening' : 'Rekening'}
                            </Label>
                            <Select
                                value={data.account_id}
                                onValueChange={(val) => setData('account_id', val)}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Pilih rekening" />
                                </SelectTrigger>
                                <SelectContent>
                                    {activeAccounts.map((acc) => (
                                        <SelectItem key={acc.id} value={String(acc.id)}>
                                            {acc.name} ({formatIDR(acc.balance)})
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            {selectedAccount && (
                                <p className="text-xs text-muted-foreground">
                                    Saldo tersedia:{' '}
                                    <MoneyText amount={selectedAccount.balance} className="font-semibold text-slate-800" />
                                </p>
                            )}
                            {errors.account_id && <p className="text-xs text-rose-600">{errors.account_id}</p>}
                        </div>

                        {data.type === 'transfer' ? (
                            <div className="space-y-1.5">
                                <Label>Ke Rekening Tujuan</Label>
                                <Select
                                    value={data.to_account_id}
                                    onValueChange={(val) => setData('to_account_id', val)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih tujuan" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {activeAccounts
                                            .filter((a) => String(a.id) !== String(data.account_id))
                                            .map((acc) => (
                                                <SelectItem key={acc.id} value={String(acc.id)}>
                                                    {acc.name} ({formatIDR(acc.balance)})
                                                </SelectItem>
                                            ))}
                                    </SelectContent>
                                </Select>
                                {errors.to_account_id && (
                                    <p className="text-xs text-rose-600">{errors.to_account_id}</p>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-1.5">
                                <Label>Kategori</Label>
                                <Select
                                    value={data.category_id}
                                    onValueChange={(val) => setData('category_id', val)}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="Pilih kategori" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {filteredCategories.map((cat) => (
                                            <SelectItem key={cat.id} value={String(cat.id)}>
                                                {cat.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.category_id && (
                                    <p className="text-xs text-rose-600">{errors.category_id}</p>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Amount & Date */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="tx-amount">Nominal (Rp)</Label>
                            <Input
                                id="tx-amount"
                                type="number"
                                min="1"
                                step="1"
                                placeholder="Contoh: 150000"
                                className="tabular-nums font-semibold"
                                value={data.amount}
                                onChange={(e) => setData('amount', e.target.value)}
                                required
                            />
                            {errors.amount && <p className="text-xs text-rose-600">{errors.amount}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="tx-date">Tanggal</Label>
                            <Input
                                id="tx-date"
                                type="date"
                                className="tabular-nums"
                                value={data.transaction_date}
                                onChange={(e) => setData('transaction_date', e.target.value)}
                                required
                            />
                            {errors.transaction_date && (
                                <p className="text-xs text-rose-600">{errors.transaction_date}</p>
                            )}
                        </div>
                    </div>

                    {/* Description & Notes */}
                    <div className="space-y-1.5">
                        <Label htmlFor="tx-desc">Keterangan</Label>
                        <Input
                            id="tx-desc"
                            placeholder={
                                data.type === 'income'
                                    ? 'Contoh: Gaji bulanan atau pembayaran klien'
                                    : data.type === 'transfer'
                                      ? 'Contoh: Top up e-wallet harian'
                                      : 'Contoh: Makan siang, listrik, atau belanja'
                            }
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            required
                        />
                        {errors.description && <p className="text-xs text-rose-600">{errors.description}</p>}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="tx-notes">Catatan Tambahan (Opsional)</Label>
                        <Input
                            id="tx-notes"
                            placeholder="Nomor referensi atau catatan singkat"
                            value={data.notes}
                            onChange={(e) => setData('notes', e.target.value)}
                        />
                    </div>

                    <DialogFooter className="pt-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing || activeAccounts.length === 0}>
                            {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                            <span>Simpan Transaksi</span>
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
