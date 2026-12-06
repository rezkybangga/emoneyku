'use client';

import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  Loader2,
  Trash2,
} from 'lucide-react';
import { compressReceiptImage } from '@/lib/image';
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

  const [receiptPreview, setReceiptPreview] = useState(null);
  const [receiptSizeKB, setReceiptSizeKB] = useState(null);
  const [receiptModified, setReceiptModified] = useState(false);
  const [loadingReceipt, setLoadingReceipt] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrorMsg('');
    setReceiptPreview(null);
    setReceiptSizeKB(null);
    setReceiptModified(false);
    setLoadingReceipt(false);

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

      if (editingTransaction.has_receipt) {
        setLoadingReceipt(true);
        fetch(`/api/transactions/${editingTransaction.id}/receipt`, { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((json) => {
            if (json?.receipt_image) {
              setReceiptPreview(json.receipt_image);
            }
          })
          .finally(() => setLoadingReceipt(false));
      }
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

  const handleReceiptSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');

    try {
      const result = await compressReceiptImage(file);
      if (result) {
        setReceiptPreview(result.dataUrl);
        setReceiptSizeKB(result.sizeKB);
        setReceiptModified(true);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Gagal memproses foto struk.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveReceipt = () => {
    setReceiptPreview(null);
    setReceiptSizeKB(null);
    setReceiptModified(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    try {
      const isEdit = Boolean(editingTransaction);
      const url = isEdit ? `/api/transactions/${editingTransaction.id}` : '/api/transactions';
      const method = isEdit ? 'PUT' : 'POST';

      const bodyPayload = {
        type,
        account_id: Number(accountId),
        to_account_id: type === 'transfer' ? Number(toAccountId) : null,
        category_id: type === 'transfer' ? null : Number(categoryId),
        amount: Number(amount),
        description,
        notes,
        transaction_date: transactionDate,
      };

      if (!isEdit) {
        bodyPayload.idempotency_key = idempotencyKey;
        bodyPayload.receipt_image = receiptPreview;
      } else if (receiptModified) {
        bodyPayload.receipt_image = receiptPreview;
      }

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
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
      <DialogContent className="sm:max-w-[540px]">
        <DialogHeader>
          <DialogTitle>
            {editingTransaction ? 'Edit Transaksi Keluar / Masuk' : 'Catat Transaksi Keluar / Masuk'}
          </DialogTitle>
          <DialogDescription>
            {editingTransaction
              ? 'Perubahan nominal, rekening, atau foto struk akan tersimpan secara atomik.'
              : 'Mendukung pemasukan, pengeluaran, transfer antar rekening, dan upload foto struk.'}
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

          {/* Upload Foto Struk */}
          <div className="space-y-2">
            <Label>Foto Struk / Bukti Transfer (Opsional)</Label>
            {loadingReceipt ? (
              <div className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>Memuat foto struk tersimpan...</span>
              </div>
            ) : receiptPreview ? (
              <div className="flex items-center justify-between gap-3 rounded-xl border bg-slate-50 p-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={receiptPreview}
                    alt="Pratinjau foto struk"
                    className="h-14 w-14 shrink-0 rounded-lg border object-cover bg-white"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-800 truncate">Foto struk terlampir</p>
                    <p className="text-[11px] text-muted-foreground">
                      {receiptSizeKB ? `Terkompresi (${receiptSizeKB} KB)` : 'Siap disimpan ke TiDB'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <label className="cursor-pointer rounded-md border bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-slate-100">
                    Ganti
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={handleReceiptSelect}
                    />
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-rose-600 hover:bg-rose-50"
                    onClick={handleRemoveReceipt}
                    title="Hapus foto struk"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-4 text-center transition-colors hover:border-emerald-400 hover:bg-emerald-50/40">
                <Camera className="h-5 w-5 text-emerald-600" />
                <span className="text-xs font-medium text-slate-700">
                  Pilih Foto Struk atau Ambil dari Kamera
                </span>
                <span className="text-[11px] text-muted-foreground">
                  JPG, PNG, WEBP • Dikompresi otomatis sebelum diunggah
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  className="hidden"
                  onChange={handleReceiptSelect}
                />
              </label>
            )}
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
