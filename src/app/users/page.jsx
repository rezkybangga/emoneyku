'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  KeyRound,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { ImageUploadField } from '@/components/ImageUploadField';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function UsersPage() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});

  // User dialog state
  const [userDialogOpen, setUserDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [roleSlug, setRoleSlug] = useState('user');
  const [password, setPassword] = useState('');
  const [avatarImage, setAvatarImage] = useState(null);
  const [avatarModified, setAvatarModified] = useState(false);
  const [userSubmitting, setUserSubmitting] = useState(false);
  const [userError, setUserError] = useState('');

  // Role dialog state
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [roleName, setRoleName] = useState('');
  const [roleSlugInput, setRoleSlugInput] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [roleSubmitting, setRoleSubmitting] = useState(false);
  const [roleError, setRoleError] = useState('');

  // Reset password dialog state
  const [resetDialogOpen, setResetDialogOpen] = useState(false);
  const [resetTargetUser, setResetTargetUser] = useState(null);
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetError, setResetError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.status === 401) {
        router.push('/login');
        return;
      }
      const meJson = await meRes.json();
      setCurrentUser(meJson.user);

      if (!['admin', 'superadmin'].includes(meJson.user?.role)) {
        setLoading(false);
        return;
      }

      const res = await fetch('/api/users', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok) {
        setUsers(json.users || []);
        setRoles(json.roles || []);
      } else {
        setFlash({ error: json.message });
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateUser = () => {
    setEditingUser(null);
    setUserError('');
    setName('');
    setEmail('');
    setPhone('');
    setAddress('');
    setRoleSlug(roles[0]?.slug || 'user');
    setPassword('');
    setAvatarImage(null);
    setAvatarModified(false);
    setUserDialogOpen(true);
  };

  const openEditUser = (u) => {
    setEditingUser(u);
    setUserError('');
    setName(u.name || '');
    setEmail(u.email || '');
    setPhone(u.phone || '');
    setAddress(u.address || '');
    setRoleSlug(u.role || 'user');
    setPassword('');
    setAvatarImage(u.avatar_image || null);
    setAvatarModified(false);
    setUserDialogOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setUserSubmitting(true);
    setUserError('');

    try {
      const url = editingUser ? `/api/users/${editingUser.id}` : '/api/users';
      const method = editingUser ? 'PUT' : 'POST';
      const payload = {
        name,
        email,
        phone,
        address,
        role: roleSlug,
        password,
      };
      if (!editingUser || avatarModified) {
        payload.avatar_image = avatarImage;
      }
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setUserError(json.message || 'Gagal menyimpan data user.');
        return;
      }
      setUserDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setUserSubmitting(false);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Hapus user "${u.name}" (${u.email})? Seluruh data milik user ini akan terhapus.`)) return;
    const res = await fetch(`/api/users/${u.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus user.' });
      return;
    }
    setFlash({ success: json.message });
    await loadData();
  };

  const openCreateRole = () => {
    setRoleError('');
    setRoleName('');
    setRoleSlugInput('');
    setRoleDesc('');
    setRoleDialogOpen(true);
  };

  const handleSaveRole = async (e) => {
    e.preventDefault();
    setRoleSubmitting(true);
    setRoleError('');

    try {
      const res = await fetch('/api/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: roleName,
          slug: roleSlugInput || roleName,
          description: roleDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setRoleError(json.message || 'Gagal membuat role baru.');
        return;
      }
      setRoleDialogOpen(false);
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setRoleSubmitting(false);
    }
  };

  const handleDeleteRole = async (role) => {
    if (!window.confirm(`Hapus role "${role.name}"?`)) return;
    const res = await fetch(`/api/roles/${role.id}`, { method: 'DELETE' });
    const json = await res.json();
    if (!res.ok) {
      setFlash({ error: json.message || 'Gagal menghapus role.' });
      return;
    }
    setFlash({ success: json.message });
    await loadData();
  };

  const openResetPassword = (u) => {
    setResetTargetUser(u);
    setResetNewPassword('');
    setResetConfirmPassword('');
    setResetError('');
    setResetDialogOpen(true);
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (resetNewPassword !== resetConfirmPassword) {
      setResetError('Konfirmasi kata sandi baru tidak cocok.');
      return;
    }

    setResetSubmitting(true);
    setResetError('');
    try {
      const res = await fetch(`/api/users/${resetTargetUser.id}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          new_password: resetNewPassword,
          confirm_password: resetConfirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setResetError(json.message || 'Gagal mereset kata sandi.');
        return;
      }
      setResetDialogOpen(false);
      setFlash({ success: json.message });
    } finally {
      setResetSubmitting(false);
    }
  };

  if (loading && !currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (currentUser && !['admin', 'superadmin'].includes(currentUser.role)) {
    return (
      <AppLayout user={currentUser} title="Manajemen User" subtitle="Akses terbatas">
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <Shield className="mx-auto h-10 w-10 text-rose-500" />
            <p className="font-semibold">Akses Khusus Administrator / Superadmin</p>
            <p className="text-sm text-muted-foreground">
              Akun Anda ({currentUser.role}) tidak memiliki izin untuk mengelola user dan role.
            </p>
          </CardContent>
        </Card>
      </AppLayout>
    );
  }

  return (
    <AppLayout
      user={currentUser}
      flash={flash}
      title="Manajemen User & Role"
      subtitle="Kelola pengguna, nomor WhatsApp, alamat, serta buat role baru untuk pengguna"
      actions={
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={openCreateRole}>
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">Buat Role Baru</span>
            <span className="sm:hidden">Role</span>
          </Button>
          <Button size="sm" onClick={openCreateUser}>
            <UserPlus className="h-4 w-4" />
            <span>Tambah User</span>
          </Button>
        </div>
      }
    >
      <Tabs defaultValue="users" className="w-full">
        <TabsList className="grid w-full grid-cols-2 sm:w-auto">
          <TabsTrigger value="users">Pengguna ({users.length})</TabsTrigger>
          <TabsTrigger value="roles">Daftar Role ({roles.length})</TabsTrigger>
        </TabsList>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>Daftar Pengguna Terdaftar</CardTitle>
              <CardDescription>
                Lengkap dengan role, nomor telepon / WhatsApp, dan alamat domisili
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 sm:p-6 sm:pt-0">
              {/* Mobile Cards */}
              <div className="divide-y md:hidden">
                {users.map((u) => (
                  <div key={u.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {u.avatar_image ? (
                          <img
                            src={u.avatar_image}
                            alt={u.name}
                            className="h-10 w-10 shrink-0 rounded-full object-cover ring-2 ring-emerald-500/40"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                            {u.name?.slice(0, 2).toUpperCase() || 'US'}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-sm">{u.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{u.email}</p>
                        </div>
                      </div>
                      <Badge variant={u.role === 'admin' ? 'default' : 'secondary'}>
                        {u.role_name}
                      </Badge>
                    </div>
                    <div className="space-y-1 text-xs text-muted-foreground">
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>{u.phone || '-'}</span>
                      </p>
                      <p className="flex items-start gap-1.5">
                        <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5 text-muted-foreground" />
                        <span>{u.address || '-'}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <Button variant="outline" size="sm" onClick={() => openEditUser(u)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                        onClick={() => openResetPassword(u)}
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Reset Sandi
                      </Button>
                      {u.id !== currentUser?.id && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          onClick={() => handleDeleteUser(u)}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Hapus
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Nama & Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>No. Telp / WA</TableHead>
                      <TableHead>Alamat</TableHead>
                      <TableHead className="text-right">Aksi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {u.avatar_image ? (
                              <img
                                src={u.avatar_image}
                                alt={u.name}
                                className="h-9 w-9 shrink-0 rounded-full object-cover ring-2 ring-emerald-500/40"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-xs font-bold text-emerald-800 dark:text-emerald-200">
                                {u.name?.slice(0, 2).toUpperCase() || 'US'}
                              </div>
                            )}
                            <div>
                              <p className="font-semibold">{u.name}</p>
                              <p className="text-xs text-muted-foreground">{u.email}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              u.role === 'superadmin'
                                ? 'warning'
                                : u.role === 'admin'
                                  ? 'default'
                                  : 'secondary'
                            }
                          >
                            {u.role_name}
                          </Badge>
                        </TableCell>
                        <TableCell className="tabular-nums text-sm">
                          {u.phone || <span className="text-muted-foreground">-</span>}
                        </TableCell>
                        <TableCell className="max-w-[240px] truncate text-sm text-muted-foreground">
                          {u.address || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditUser(u)}
                              title="Edit profil, email, no HP, role"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50"
                              onClick={() => openResetPassword(u)}
                              title="Reset kata sandi user ini"
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                            {u.id !== currentUser?.id && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700"
                                onClick={() => handleDeleteUser(u)}
                                title="Hapus user"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((r) => (
              <Card key={r.id}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <CardTitle className="text-base">{r.name}</CardTitle>
                      <CardDescription>Kode role: {r.slug}</CardDescription>
                    </div>
                    <Badge variant={r.is_system ? 'secondary' : 'success'}>
                      {r.is_system ? 'Bawaan' : 'Kustom'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs text-muted-foreground min-h-[32px]">
                    {r.description || 'Role khusus pengguna aplikasi.'}
                  </p>
                  <div className="flex items-center justify-between border-t pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Users className="h-3.5 w-3.5" /> {r.users_count} pengguna
                    </span>
                    {!r.is_system && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-rose-600 hover:bg-rose-50"
                        onClick={() => handleDeleteRole(r)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Hapus
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Dialog Tambah / Edit User */}
      <Dialog open={userDialogOpen} onOpenChange={setUserDialogOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingUser ? `Edit User: ${editingUser.name}` : 'Tambah User Baru'}</DialogTitle>
            <DialogDescription>
              Lengkapi identitas user, role akses, nomor telp/WA, dan alamat.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveUser} className="space-y-4">
            {userError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {userError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-name">Nama Lengkap</Label>
                <Input
                  id="u-name"
                  placeholder="Nama lengkap user"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-email">Email</Label>
                <Input
                  id="u-email"
                  type="email"
                  placeholder="user@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="u-phone">Nomor Telp / WhatsApp</Label>
                <Input
                  id="u-phone"
                  placeholder="081234567890"
                  className="tabular-nums"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Role Pengguna</Label>
                <Select value={roleSlug} onValueChange={setRoleSlug}>
                  <SelectTrigger>
                    <SelectValue placeholder="Pilih role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roles.map((r) => (
                      <SelectItem key={r.slug} value={r.slug}>
                        {r.name} ({r.slug})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-address">Alamat Lengkap</Label>
              <Input
                id="u-address"
                placeholder="Jl. Merdeka No. 10, Jakarta"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="u-pass">
                {editingUser ? 'Kata Sandi Baru (Kosongkan jika tidak diubah)' : 'Kata Sandi'}
              </Label>
              <Input
                id="u-pass"
                type="password"
                placeholder="Minimal 8 karakter"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required={!editingUser}
              />
            </div>

            <ImageUploadField
              label="Foto Profil Pengguna (Opsional)"
              helperText="Akan tampil sebagai foto profil di sidebar & daftar pengguna"
              value={avatarImage}
              onChange={(dataUrl) => {
                setAvatarImage(dataUrl);
                setAvatarModified(true);
              }}
              onError={setUserError}
            />

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setUserDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={userSubmitting}>
                {userSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{editingUser ? 'Simpan Perubahan' : 'Buat User'}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Buat Role Baru */}
      <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Buat Role User Baru</DialogTitle>
            <DialogDescription>
              Role baru dapat langsung dipilih saat menambah atau mengedit pengguna.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveRole} className="space-y-4">
            {roleError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {roleError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="r-name">Nama Role</Label>
              <Input
                id="r-name"
                placeholder="Contoh: Kasir, Bendahara, Auditor"
                value={roleName}
                onChange={(e) => {
                  setRoleName(e.target.value);
                  setRoleSlugInput(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '_')
                      .replace(/^_+|_+$/g, '')
                  );
                }}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="r-slug">Kode Role (Slug)</Label>
              <Input
                id="r-slug"
                placeholder="contoh: bendahara"
                value={roleSlugInput}
                onChange={(e) => setRoleSlugInput(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="r-desc">Deskripsi Role (Opsional)</Label>
              <Input
                id="r-desc"
                placeholder="Tugas atau cakupan akses role ini"
                value={roleDesc}
                onChange={(e) => setRoleDesc(e.target.value)}
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setRoleDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={roleSubmitting}>
                {roleSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Simpan Role</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Dialog Reset Password User */}
      <Dialog open={resetDialogOpen} onOpenChange={setResetDialogOpen}>
        <DialogContent className="sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-amber-600" />
              <span>Reset Kata Sandi User</span>
            </DialogTitle>
            <DialogDescription>
              Atur kata sandi baru untuk <strong>{resetTargetUser?.name}</strong> ({resetTargetUser?.email}).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleResetPassword} className="space-y-4">
            {resetError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {resetError}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="rp-new">Kata Sandi Baru</Label>
              <Input
                id="rp-new"
                type="password"
                placeholder="Minimal 8 karakter"
                value={resetNewPassword}
                onChange={(e) => setResetNewPassword(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="rp-confirm">Konfirmasi Kata Sandi Baru</Label>
              <Input
                id="rp-confirm"
                type="password"
                placeholder="Ulangi kata sandi baru"
                value={resetConfirmPassword}
                onChange={(e) => setResetConfirmPassword(e.target.value)}
                required
              />
            </div>

            <DialogFooter className="pt-2">
              <Button type="button" variant="outline" onClick={() => setResetDialogOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={resetSubmitting}>
                {resetSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Reset Kata Sandi</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
