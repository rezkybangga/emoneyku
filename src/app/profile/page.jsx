'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { KeyRound, Loader2, Save, ShieldCheck, User } from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { ImageUploadField } from '@/components/ImageUploadField';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ProfilePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [flash, setFlash] = useState({});

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [avatarImage, setAvatarImage] = useState(null);
  const [avatarModified, setAvatarModified] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const json = await res.json();
      if (json?.user) {
        setUser(json.user);
        setName(json.user.name || '');
        setPhone(json.user.phone || '');
        setAddress(json.user.address || '');
        setAvatarImage(json.user.avatar_image || null);
        setAvatarModified(false);
      }
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setFlash({});
    try {
      const payload = { name, phone, address };
      if (avatarModified) {
        payload.avatar_image = avatarImage;
      }
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFlash({ error: json.message || 'Gagal memperbarui profil.' });
        return;
      }
      setFlash({ success: json.message });
      await loadData();
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setFlash({});
    if (newPassword !== confirmPassword) {
      setFlash({ error: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFlash({ error: json.message || 'Gagal mengganti kata sandi.' });
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFlash({ success: json.message });
    } finally {
      setSavingPassword(false);
    }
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
      title="Profil & Ganti Password"
      subtitle="Kelola informasi kontak pribadi dan reset kata sandi akun Anda sendiri"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profil Pribadi */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-emerald-600" />
                <span>Profil Akun Saya</span>
              </CardTitle>
              <Badge variant={user?.role === 'superadmin' ? 'warning' : 'secondary'}>
                Role: {user?.role}
              </Badge>
            </div>
            <CardDescription>
              Email dan role dikelola melalui Manajemen User oleh Administrator / Superadmin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <Label>Email Akun</Label>
                <Input value={user?.email || ''} disabled className="bg-muted" />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-name">Nama Lengkap</Label>
                <Input
                  id="p-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-phone">Nomor Telp / WhatsApp</Label>
                <Input
                  id="p-phone"
                  className="tabular-nums"
                  placeholder="081234567890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="p-address">Alamat</Label>
                <Input
                  id="p-address"
                  placeholder="Alamat lengkap Anda"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>

              <ImageUploadField
                label="Foto Profil (Opsional)"
                helperText="Foto ini akan tampil di sidebar aplikasi Anda"
                value={avatarImage}
                onChange={(dataUrl) => {
                  setAvatarImage(dataUrl);
                  setAvatarModified(true);
                }}
                onError={(msg) => msg && setFlash({ error: msg })}
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={savingProfile}>
                  {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  <span>Simpan Profil</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Ganti / Reset Password Sendiri */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-600" />
              <span>Reset / Ganti Password Akun</span>
            </CardTitle>
            <CardDescription>
              Perubahan ini hanya berlaku untuk akun Anda sendiri ({user?.email}).
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="cp-old">Kata Sandi Lama</Label>
                <Input
                  id="cp-old"
                  type="password"
                  placeholder="Masukkan kata sandi saat ini"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-new">Kata Sandi Baru</Label>
                <Input
                  id="cp-new"
                  type="password"
                  placeholder="Minimal 8 karakter"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="cp-confirm">Konfirmasi Kata Sandi Baru</Label>
                <Input
                  id="cp-confirm"
                  type="password"
                  placeholder="Ulangi kata sandi baru"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/50 p-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5" />
                <span>
                  Setiap pengguna hanya dapat mereset kata sandi akunnya sendiri, kecuali{' '}
                  <strong>Administrator</strong> dan <strong>Superadmin</strong> melalui menu Manajemen User.
                </span>
              </div>

              <div className="flex justify-end pt-1">
                <Button type="submit" disabled={savingPassword}>
                  {savingPassword ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                  <span>Perbarui Kata Sandi</span>
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
