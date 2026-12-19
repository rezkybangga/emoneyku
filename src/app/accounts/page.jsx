'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Check,
  Copy,
  CreditCard,
  Download,
  Image as ImageIcon,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  TrendingUp,
  UserRound,
  Wallet,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  buildAccountCardFilename,
  downloadAccountCardImage,
  downloadAllAccountsSheetImage,
  generateAccountCardDataUrl,
  generateAllAccountsSheetDataUrl,
} from '@/lib/accountCardImage';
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

export default function AccountsPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [accounts, setAccounts] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [activeCount, setActiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('bank');
  const [institution, setInstitution] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [initialBalance, setInitialBalance] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [color, setColor] = useState('emerald');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Modal pratinjau & unduh gambar Info Rekening (PNG)
  const [cardPreviewOpen, setCardPreviewOpen] = useState(false);
  const [cardAccount, setCardAccount] = useState(null);
  const [cardImageUrl, setCardImageUrl] = useState(null);
  const [copiedNum, setCopiedNum] = useState(false);

  // Modal pratinjau & unduh Semua Rekening sekaligus (1 IMG)
  const [allSheetOpen, setAllSheetOpen] = useState(false);
  const [allSheetUrl, setAllSheetUrl] = useState(null);
  const [allSheetCount, setAllSheetCount] = useState(0);

  const loadData = useCallback(async () => {
    try {
      const [meRes, accRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/accounts', { cache: 'no-store' }),
      ]);
      if (meRes.status === 401 || accRes.status === 401) {
        router.push('/login');
        return;
      }
      const meJson = await meRes.json();
      const accJson = await accRes.json();
      setUser(meJson.user);
      setAccounts(accJson.accounts || []);
      setTotalBalance(accJson.totalBalance || 0);
      setActiveCount(accJson.activeCount || 0);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
    setEditingAccount(null);
    setFormError('');
    setName('');
    setType('bank');
    setInstitution('');
    setAccountNumber('');
    setAccountHolder('');
    setInitialBalance('0');
    setIsActive(true);
    setColor('emerald');
    setDialogOpen(true);
  };

  const openEdit = (acc) => {
    setEditingAccount(acc);
    setFormError('');
    setName(acc.name);
    setType(acc.type);
    setInstitution(acc.institution || '');
    setAccountNumber(acc.account_number || '');
    setAccountHolder(acc.account_holder || '');
    setInitialBalance('0');
    setIsActive(Boolean(acc.is_active));
    setColor(acc.color || 'emerald');
    setDialogOpen(true);
  };

  const openCardPreview = (acc) => {
    setCardAccount(acc);
    setCopiedNum(false);
    setCardImageUrl(generateAccountCardDataUrl(acc));
    setCardPreviewOpen(true);
  };

  const handleQuickDownloadCard = (acc) => {
    downloadAccountCardImage(acc);
    setFlash({ success: `Kartu info rekening '${acc.name}' berhasil diunduh (PNG).` });
  };

  const getAccountsForSheet = () => {
    const active = accounts.filter((a) => a.is_active);
    return active.length > 0 ? active : accounts;
  };

  const openAllAccountsSheet = () => {
    const targetList = getAccountsForSheet();
    if (!targetList.length) return;
    setAllSheetCount(targetList.length);
    setAllSheetUrl(
      generateAllAccountsSheetDataUrl(targetList, {
        ownerName: user?.name || '',
      })
    );
    setAllSheetOpen(true);
  };

  const handleQuickDownloadAllSheet = () => {
    const targetList = getAccountsForSheet();
    if (!targetList.length) return;
    downloadAllAccountsSheetImage(targetList, { ownerName: user?.name || '' });
    setFlash({
      success: `Gambar daftar semua rekening (${targetList.length} rekening) berhasil diunduh (PNG).`,
    });
  };

  const handleCopyAccountNumber = async () => {
    if (!cardAccount?.account_number) return;
    try {
      await navigator.clipboard.writeText(cardAccount.account_number);
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');

    try {
      const url = editingAccount ? `/api/accounts/${editingAccount.id}` : '/api/accounts';
      const method = editingAccount ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          type,
          institution,
          account_number: accountNumber,
          account_holder: accountHolder,
          initial_balance: Number(initialBalance || 0),
          is_active: isActive,
          color,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.message || 'Gagal menyimpan rekening.');
        return;
      }
      setDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (acc) => {
    if (!window.confirm(`Hapus rekening "${acc.name}"?`)) return;
    const res = await fetch(`/api/accounts/${acc.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus rekening.' });
      return;
    }
    setFlash({ success: json.message });
    await loadData();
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
      title="Saldo & Rekening"
      subtitle="Masukkan rekening bank, e-wallet, atau tunai dan pantau saldo real-time"
      actions={
        <div className="flex items-center gap-2">
          {accounts.length > 0 && (
            <Button size="sm" variant="outline" onClick={openAllAccountsSheet}>
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Semua Rekening (IMG)</span>
            </Button>
          )}
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            <span>Tambah Rekening</span>
          </Button>
        </div>
      }
    >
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
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            {accounts.length > 0 && (
              <Button
                type="button"
                variant="outline"
                className="border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                onClick={openAllAccountsSheet}
              >
                <ImageIcon className="h-4 w-4" />
                <span>Unduh Semua (1 IMG)</span>
              </Button>
            )}
            <Button
              variant="secondary"
              className="bg-white text-emerald-800 hover:bg-emerald-50"
              onClick={openCreate}
            >
              <Plus className="h-4 w-4" />
              <span>Masukkan Rekening Baru</span>
            </Button>
          </div>
        </CardContent>
      </Card>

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
                className={cn('relative overflow-hidden transition-shadow hover:shadow-md', !acc.is_active && 'opacity-65 bg-muted/40')}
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
                    <p className="mt-0.5 text-2xl font-bold text-foreground">
                      <MoneyText amount={acc.balance} />
                    </p>
                    {acc.account_number && (
                      <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                        No. Rek: <span className="font-medium text-foreground">{acc.account_number}</span>
                      </p>
                    )}
                    {acc.account_holder && (
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
                        <UserRound className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">a.n. {acc.account_holder}</span>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/60"
                        onClick={() => openCardPreview(acc)}
                        title="Lihat kartu info rekening (IMG)"
                      >
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>Info IMG</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        className="h-8 w-8"
                        onClick={() => handleQuickDownloadCard(acc)}
                        title="Unduh kartu info rekening (PNG)"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button type="button" variant="outline" size="sm" className="h-8 text-xs" onClick={() => openEdit(acc)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700"
                        onClick={() => handleDelete(acc)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Hapus
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingAccount ? `Edit Rekening: ${editingAccount.name}` : 'Masukkan Rekening Baru'}
            </DialogTitle>
            <DialogDescription>
              {editingAccount
                ? 'Ubah informasi rekening. Saldo hanya berubah melalui transaksi ledger.'
                : 'Saldo awal dicatat otomatis sebagai opening balance pada ledger.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="acc-name">Nama Rekening</Label>
              <Input
                id="acc-name"
                placeholder="Contoh: BCA Utama, GoPay, Dompet Tunai"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Jenis Rekening</Label>
                <Select value={type} onValueChange={setType}>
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
                <Select value={color} onValueChange={setColor}>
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
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="acc-num">Nomor Rekening / HP (Opsional)</Label>
                <Input
                  id="acc-num"
                  className="tabular-nums"
                  placeholder="Contoh: 8830-1122-90"
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="acc-holder">Atas Nama Bank / Pemilik Rekening (Opsional)</Label>
              <Input
                id="acc-holder"
                placeholder="Contoh: Rezky Bangga Pratama"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
              />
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
                  value={initialBalance}
                  onChange={(e) => setInitialBalance(e.target.value)}
                />
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <p className="text-sm font-medium">Status Rekening</p>
                  <p className="text-xs text-muted-foreground">Rekening nonaktif tidak dapat menerima transaksi baru.</p>
                </div>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              </div>
            )}

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingAccount ? 'Simpan Perubahan' : 'Tambah Rekening'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Pratinjau & Unduh Kartu Info Rekening (IMG / PNG) */}
      <Dialog open={cardPreviewOpen} onOpenChange={setCardPreviewOpen}>
        <DialogContent className="w-[95vw] max-w-2xl max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <span>Kartu Info Rekening (IMG)</span>
            </DialogTitle>
            <DialogDescription>
              Siap diunduh dan dibagikan untuk keperluan transfer (tanpa menampilkan saldo).
            </DialogDescription>
          </DialogHeader>

          {cardImageUrl && (
            <div className="rounded-2xl border bg-muted/40 p-2 sm:p-3">
              <img
                src={cardImageUrl}
                alt={`Info Rekening ${cardAccount?.name || ''}`}
                className="w-full h-auto rounded-xl shadow-md"
              />
            </div>
          )}

          {cardAccount && (
            <div className="grid grid-cols-1 gap-2 rounded-xl border bg-muted/30 p-3 text-xs sm:grid-cols-3">
              <div>
                <span className="text-muted-foreground">Bank / Penyedia</span>
                <p className="font-semibold text-foreground">
                  {cardAccount.institution || cardAccount.name}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Nomor Rekening</span>
                <p className="font-semibold text-foreground tabular-nums">
                  {cardAccount.account_number || '-'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Atas Nama</span>
                <p className="font-semibold text-foreground">
                  {cardAccount.account_holder || '-'}
                </p>
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            {cardAccount?.account_number && (
              <Button type="button" variant="outline" onClick={handleCopyAccountNumber}>
                {copiedNum ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                <span>{copiedNum ? 'Tersalin!' : 'Salin No. Rek'}</span>
              </Button>
            )}
            {cardImageUrl && cardAccount && (
              <Button asChild>
                <a href={cardImageUrl} download={buildAccountCardFilename(cardAccount)}>
                  <Download className="h-4 w-4" />
                  <span>Unduh Gambar (PNG)</span>
                </a>
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => setCardPreviewOpen(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Pratinjau & Unduh Semua Rekening Sekaligus (1 IMG / PNG) */}
      <Dialog open={allSheetOpen} onOpenChange={setAllSheetOpen}>
        <DialogContent className="w-[95vw] max-w-3xl max-h-[92vh] flex flex-col p-4 sm:p-6">
          <DialogHeader className="shrink-0">
            <DialogTitle className="flex items-center gap-2">
              <ImageIcon className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <span>Daftar Semua Rekening ({allSheetCount} Rekening • 1 IMG)</span>
            </DialogTitle>
            <DialogDescription>
              Seluruh rekening aktif digabung rapi ke dalam 1 gambar PNG lengkap dengan nama bank, nomor rekening, dan atas nama (tanpa saldo).
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-auto rounded-2xl border bg-muted/40 p-2 sm:p-3">
            {allSheetUrl && (
              <img
                src={allSheetUrl}
                alt="Daftar Semua Rekening"
                className="w-full h-auto rounded-xl shadow-md"
              />
            )}
          </div>

          <DialogFooter className="shrink-0 gap-2 sm:gap-2">
            {allSheetUrl && (
              <Button type="button" onClick={handleQuickDownloadAllSheet}>
                <Download className="h-4 w-4" />
                <span>Unduh Semua Rekening (PNG)</span>
              </Button>
            )}
            <Button type="button" variant="outline" onClick={() => setAllSheetOpen(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
