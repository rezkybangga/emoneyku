'use client';

import { useEffect, useState } from 'react';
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
  editingTransaction = null,
  onSuccess,
}) {
  const activeAccounts = accounts.filter((a) => a.is_active);
  const today = new Date().toISOString().slice(0, 10);

  const [type, setType] = useState(defaultType);
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [transactionDate, setTransactionDate] = useState(today);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');

    if (editingTransaction) {
      const txType = editingTransaction.type || 'expense';
      setType(txType);
      setAccountId(editingTransaction.account_id ? String(editingTransaction.account_id) : '');
      setToAccountId(editingTransaction.to_account_id ? String(editingTransaction.to_account_id) : '');
      setCategoryId(editingTransaction.category_id ? String(editingTransaction.category_id) : '');
      setAmount(String(editingTransaction.amount || ''));
      setDescription(editingTransaction.description || '');
      setNotes(editingTransaction.notes || '');
      setTransactionDate(editingTransaction.transaction_date || today);
      setIdempotencyKey('');
      return;
    }

    const firstAcc = activeAccounts[0]?.id ? String(activeAccounts[0].id) : '';
    const secondAcc = activeAccounts[1]?.id ? String(activeAccounts[1].id) : '';
    const firstCat = categories.find((c) => c.type === defaultType)?.id;

    setType(defaultType);
    setAccountId(firstAcc);
    setToAccountId(secondAcc);
    setCategoryId(defaultType === 'transfer' ? '' : firstCat ? String(firstCat) : '');
    setAmount('');
    setDescription('');
    setNotes('');
    setTransactionDate(today);
    setIdempotencyKey(
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `tx-${Date.now()}`
    );
  }, [open, defaultType, editingTransaction]);

  const filteredCategories = categories.filter((c) => c.type === type);
  const selectedAccount = accounts.find((a) => String(a.id) === String(accountId));

  const handleTypeChange = (nextType) => {
    setType(nextType);
    const matching = categories.find((c) => c.type === nextType);
    setCategoryId(nextType === 'transfer' ? '' : matching ? String(matching.id) : '');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    try {
      const isEdit = Boolean(editingTransaction);
      const url = isEdit ? `/api/transactions/${editingTransaction.id}` : '/api/transactions';
      const method = isEdit ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          account_id: Number(accountId),
          to_account_id: type === 'transfer' ? Number(toAccountId) : null,
          category_id: type === 'transfer' ? null : Number(categoryId),
          amount: Number(amount),
          description,
          notes,
          transaction_date: transactionDate,
          ...(isEdit ? {} : { idempotency_key: idempotencyKey }),
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.message || 'Gagal menyimpan transaksi.');
        return;
      }

      onOpenChange(false);
      if (onSuccess) await onSuccess(payload.message);
    } catch {
      setErrorMsg('Koneksi bermasalah. Silakan coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle>
            {editingTransaction ? 'Edit Transaksi Keluar / Masuk' : 'Catat Transaksi Keluar / Masuk'}
          </DialogTitle>
          <DialogDescription>
            {editingTransaction
              ? 'Perubahan nominal, rekening, atau tipe akan menyesuaikan saldo secara atomik.'
              : 'Diproses secara atomik dengan TiDB Cloud row-level locking (`SELECT ... FOR UPDATE`).'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-100 p-1">
            {[
              { value: 'expense', label: 'Keluar', icon: ArrowUpRight, activeClass: 'bg-rose-600 text-white' },
              { value: 'income', label: 'Masuk', icon: ArrowDownLeft, activeClass: 'bg-emerald-600 text-white' },
              { value: 'transfer', label: 'Transfer', icon: ArrowLeftRight, activeClass: 'bg-sky-600 text-white' },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = type === tab.value;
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

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{type === 'transfer' ? 'Dari Rekening' : 'Rekening'}</Label>
              <Select value={accountId} onValueChange={setAccountId}>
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
                  Saldo saat ini:{' '}
                  <MoneyText amount={selectedAccount.balance} className="font-semibold text-slate-800" />
                </p>
              )}
            </div>

            {type === 'transfer' ? (
              <div className="space-y-1.5">
                <Label>Ke Rekening Tujuan</Label>
                <Select value={toAccountId} onValueChange={setToAccountId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih tujuan" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeAccounts
                      .filter((a) => String(a.id) !== String(accountId))
                      .map((acc) => (
                        <SelectItem key={acc.id} value={String(acc.id)}>
                          {acc.name} ({formatIDR(acc.balance)})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label>Kategori</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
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
              </div>
            )}
          </div>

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
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="tx-date">Tanggal</Label>
              <Input
                id="tx-date"
                type="date"
                className="tabular-nums"
                value={transactionDate}
                onChange={(e) => setTransactionDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-desc">Keterangan</Label>
            <Input
              id="tx-desc"
              placeholder={
                type === 'income'
                  ? 'Contoh: Gaji bulanan atau pembayaran klien'
                  : type === 'transfer'
                    ? 'Contoh: Top up e-wallet harian'
                    : 'Contoh: Makan siang, listrik, atau belanja'
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="tx-notes">Catatan Tambahan (Opsional)</Label>
            <Input
              id="tx-notes"
              placeholder="Nomor referensi atau catatan singkat"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={submitting || activeAccounts.length === 0}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{editingTransaction ? 'Simpan Perubahan' : 'Simpan Transaksi'}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
