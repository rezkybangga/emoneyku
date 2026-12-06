'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  Image as ImageIcon,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { captureVideoFrameAsReceipt, compressReceiptImage } from '@/lib/image';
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

  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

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
  const [cameraOpen, setCameraOpen] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!open) {
      stopCameraStream();
      return;
    }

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

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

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

  const handleOpenDirectCamera = async () => {
    setErrorMsg('');
    const isMobile =
      typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

    if (isMobile || !navigator?.mediaDevices?.getUserMedia) {
      cameraInputRef.current?.click();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);
    } catch {
      cameraInputRef.current?.click();
    }
  };

  const handleSnapWebcam = () => {
    try {
      const result = captureVideoFrameAsReceipt(videoRef.current);
      setReceiptPreview(result.dataUrl);
      setReceiptSizeKB(result.sizeKB);
      setReceiptModified(true);
      stopCameraStream();
    } catch (err) {
      setErrorMsg(err.message || 'Gagal mengambil gambar dari kamera.');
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

      stopCameraStream();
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
            <div className="rounded-lg border border-rose-200 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/60 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-muted p-1">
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
                    isActive ? tab.activeClass : 'text-muted-foreground hover:text-foreground'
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
                  <MoneyText amount={selectedAccount.balance} className="font-semibold text-foreground" />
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

          {/* Hidden Inputs: 1 untuk Galeri/File, 1 untuk Kamera HP */}
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={handleReceiptSelect}
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleReceiptSelect}
          />

          {/* Upload Foto Struk: Pilih Galeri atau Foto Langsung */}
          <div className="space-y-2">
            <Label>Foto Struk / Bukti Transfer (Opsional)</Label>

            {cameraOpen ? (
              <div className="space-y-2.5 rounded-xl border bg-slate-950 p-3 text-white">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="max-h-56 w-full rounded-lg bg-black object-cover"
                />
                <div className="flex items-center justify-between gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-slate-300 hover:bg-slate-800 hover:text-white"
                    onClick={stopCameraStream}
                  >
                    <X className="h-4 w-4" /> Batal
                  </Button>
                  <Button type="button" size="sm" onClick={handleSnapWebcam}>
                    <Camera className="h-4 w-4" /> Ambil Foto Sekarang
                  </Button>
                </div>
              </div>
            ) : loadingReceipt ? (
              <div className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
                <span>Memuat foto struk tersimpan...</span>
              </div>
            ) : receiptPreview ? (
              <div className="space-y-2 rounded-xl border bg-muted/50 p-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={receiptPreview}
                      alt="Pratinjau foto struk"
                      className="h-14 w-14 shrink-0 rounded-lg border object-cover bg-background"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">Foto struk terlampir</p>
                      <p className="text-[11px] text-muted-foreground">
                        {receiptSizeKB ? `Terkompresi (${receiptSizeKB} KB)` : 'Siap disimpan'}
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 shrink-0"
                    onClick={handleRemoveReceipt}
                    title="Hapus foto struk"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-background text-xs"
                    onClick={() => galleryInputRef.current?.click()}
                  >
                    <ImageIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Ganti dari Galeri</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="bg-background text-xs"
                    onClick={handleOpenDirectCamera}
                  >
                    <Camera className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Foto Ulang</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed bg-muted/40 p-3 space-y-2.5">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 bg-background justify-center gap-2 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/50"
                    onClick={() => galleryInputRef.current?.click()}
                  >
                    <ImageIcon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-semibold">Pilih dari Galeri</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 bg-background justify-center gap-2 hover:border-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/50"
                    onClick={handleOpenDirectCamera}
                  >
                    <Camera className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                    <span className="text-xs font-semibold">Foto Langsung</span>
                  </Button>
                </div>
                <p className="text-center text-[11px] text-muted-foreground">
                  JPG, PNG, WEBP • Dikompresi otomatis sebelum diunggah
                </p>
              </div>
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
