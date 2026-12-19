'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowDownLeft, ArrowUpRight, Loader2, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { COLOR_SWATCHES, cn } from '@/lib/utils';

const COLOR_OPTIONS = [
  { value: 'emerald', label: 'Emerald' },
  { value: 'teal', label: 'Teal' },
  { value: 'sky', label: 'Biru Langit' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'violet', label: 'Violet' },
  { value: 'amber', label: 'Amber' },
  { value: 'rose', label: 'Rose' },
  { value: 'red', label: 'Merah' },
  { value: 'cyan', label: 'Cyan' },
  { value: 'slate', label: 'Slate' },
];

export default function CategoriesPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [name, setName] = useState('');
  const [type, setType] = useState('expense');
  const [color, setColor] = useState('rose');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [meRes, catRes] = await Promise.all([
        fetch('/api/auth/me', { cache: 'no-store' }),
        fetch('/api/categories', { cache: 'no-store' }),
      ]);
      if (meRes.status === 401 || catRes.status === 401) {
        router.push('/login');
        return;
      }
      const meJson = await meRes.json();
      const catJson = await catRes.json();
      setUser(meJson.user);
      setCategories(catJson.categories || []);
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = (defaultType = 'expense') => {
    setEditingCategory(null);
    setFormError('');
    setName('');
    setType(defaultType);
    setColor(defaultType === 'income' ? 'emerald' : 'rose');
    setDescription('');
    setDialogOpen(true);
  };

  const openEdit = (cat) => {
    setEditingCategory(cat);
    setFormError('');
    setName(cat.name);
    setType(cat.type);
    setColor(cat.color || 'emerald');
    setDescription(cat.description || '');
    setDialogOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');

    try {
      const url = editingCategory ? `/api/categories/${editingCategory.id}` : '/api/categories';
      const method = editingCategory ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, type, color, description }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFormError(json.message || 'Gagal menyimpan kategori.');
        return;
      }
      setDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Hapus kategori "${cat.name}"?`)) return;
    const res = await fetch(`/api/categories/${cat.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus kategori.' });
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

  const expenseList = categories.filter((c) => c.type === 'expense');
  const incomeList = categories.filter((c) => c.type === 'income');

  const renderList = (items, emptyType) => {
    if (items.length === 0) {
      return (
        <div className="rounded-xl border border-dashed p-10 text-center space-y-3">
          <Tags className="mx-auto h-9 w-9 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Belum ada kategori {emptyType === 'income' ? 'pemasukan' : 'pengeluaran'}.
          </p>
          <Button size="sm" onClick={() => openCreate(emptyType)}>
            <Plus className="h-4 w-4" /> Tambah Kategori
          </Button>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((cat) => {
          const swatch = COLOR_SWATCHES[cat.color] || COLOR_SWATCHES.emerald;
          const isIncome = cat.type === 'income';

          return (
            <Card key={cat.id} className="flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={cn('rounded-xl border p-2.5 shrink-0', swatch.soft)}>
                      {isIncome ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{cat.name}</CardTitle>
                      <CardDescription className="truncate">
                        {cat.transactions_count ?? 0} transaksi tercatat
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant={isIncome ? 'success' : 'destructive'}>
                    {isIncome ? 'Masuk' : 'Keluar'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground min-h-[32px]">
                  {cat.description || 'Tidak ada deskripsi tambahan.'}
                </p>
                <div className="flex items-center justify-end gap-2 border-t pt-3">
                  <Button variant="outline" size="sm" onClick={() => openEdit(cat)}>
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700"
                    onClick={() => handleDelete(cat)}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Hapus
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    );
  };

  return (
    <AppLayout
      user={user}
      flash={flash}
      title="Kategori Transaksi"
      subtitle="Kelompokkan pemasukan dan pengeluaran agar analisis arus kas lebih akurat"
    >
      <Tabs defaultValue="expense" className="w-full space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <TabsList className="grid w-full grid-cols-2 sm:w-auto">
            <TabsTrigger value="expense">Pengeluaran ({expenseList.length})</TabsTrigger>
            <TabsTrigger value="income">Pemasukan ({incomeList.length})</TabsTrigger>
          </TabsList>

          <Button size="sm" onClick={() => openCreate('expense')} className="self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            <span>Tambah Kategori Baru</span>
          </Button>
        </div>

        <TabsContent value="expense">{renderList(expenseList, 'expense')}</TabsContent>
        <TabsContent value="income">{renderList(incomeList, 'income')}</TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>
              {editingCategory ? `Edit Kategori: ${editingCategory.name}` : 'Tambah Kategori Baru'}
            </DialogTitle>
            <DialogDescription>Atur nama, tipe arus kas, dan warna label kategori.</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            {formError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Nama Kategori</Label>
              <Input
                id="cat-name"
                placeholder="Contoh: Makan & Minum, Gaji, Investasi"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tipe Arus Kas</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="expense">Pengeluaran</SelectItem>
                    <SelectItem value="income">Pemasukan</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Warna</Label>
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

            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Deskripsi (Opsional)</Label>
              <Input
                id="cat-desc"
                placeholder="Penjelasan singkat kategori ini"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingCategory ? 'Simpan Perubahan' : 'Simpan Kategori'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
