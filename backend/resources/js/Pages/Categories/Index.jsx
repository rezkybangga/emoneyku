import { useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { ArrowDownLeft, ArrowUpRight, Loader2, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import AppLayout from '@/layouts/AppLayout';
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

export default function CategoriesIndex({ categories = [] }) {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        name: '',
        type: 'expense',
        icon: 'wallet',
        color: 'rose',
        description: '',
    });

    const openCreate = (defaultType = 'expense') => {
        setEditingCategory(null);
        clearErrors();
        setData({
            name: '',
            type: defaultType,
            icon: 'wallet',
            color: defaultType === 'income' ? 'emerald' : 'rose',
            description: '',
        });
        setDialogOpen(true);
    };

    const openEdit = (cat) => {
        setEditingCategory(cat);
        clearErrors();
        setData({
            name: cat.name,
            type: cat.type,
            icon: cat.icon || 'wallet',
            color: cat.color || 'emerald',
            description: cat.description || '',
        });
        setDialogOpen(true);
    };

    const submit = (e) => {
        e.preventDefault();
        if (editingCategory) {
            put(`/categories/${editingCategory.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setDialogOpen(false);
                    reset();
                },
            });
        } else {
            post('/categories', {
                preserveScroll: true,
                onSuccess: () => {
                    setDialogOpen(false);
                    reset();
                },
            });
        }
    };

    const handleDelete = (cat) => {
        if (!window.confirm(`Hapus kategori "${cat.name}"?`)) return;
        router.delete(`/categories/${cat.id}`, { preserveScroll: true });
    };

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
                                            {isIncome ? (
                                                <ArrowDownLeft className="h-4 w-4" />
                                            ) : (
                                                <ArrowUpRight className="h-4 w-4" />
                                            )}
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
                                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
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
            title="Kategori Transaksi"
            subtitle="Kelompokkan pemasukan dan pengeluaran agar analisis arus kas lebih akurat"
            actions={
                <Button size="sm" onClick={() => openCreate('expense')}>
                    <Plus className="h-4 w-4" />
                    <span>Tambah Kategori</span>
                </Button>
            }
        >
            <Head title="Kategori" />

            <Tabs defaultValue="expense" className="w-full">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <TabsList className="grid w-full grid-cols-2 sm:w-auto">
                        <TabsTrigger value="expense">Pengeluaran ({expenseList.length})</TabsTrigger>
                        <TabsTrigger value="income">Pemasukan ({incomeList.length})</TabsTrigger>
                    </TabsList>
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
                        <DialogDescription>
                            Atur nama, tipe arus kas, dan warna label kategori.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={submit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="cat-name">Nama Kategori</Label>
                            <Input
                                id="cat-name"
                                placeholder="Contoh: Makan & Minum, Gaji, Investasi"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                required
                            />
                            {errors.name && <p className="text-xs text-rose-600">{errors.name}</p>}
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Tipe Arus Kas</Label>
                                <Select value={data.type} onValueChange={(v) => setData('type', v)}>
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

                        <div className="space-y-1.5">
                            <Label htmlFor="cat-desc">Deskripsi (Opsional)</Label>
                            <Input
                                id="cat-desc"
                                placeholder="Penjelasan singkat kategori ini"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                                <span>{editingCategory ? 'Simpan Perubahan' : 'Simpan Kategori'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
