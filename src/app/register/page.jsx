'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, UserPlus, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/ThemeToggle';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [appName, setAppName] = useState('emoneyku');
  const [allowReg, setAllowReg] = useState(true);

  useEffect(() => {
    fetch('/api/settings/public', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.settings) {
          setAppName(json.settings.app_name || 'emoneyku');
          setAllowReg(json.settings.allow_registration !== false);
          document.title = `Daftar — ${json.settings.app_name || 'emoneyku'}`;
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      setError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, address, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || 'Gagal mendaftar.');
        return;
      }
      router.push('/dashboard');
      router.refresh();
    } catch {
      setError('Gagal terhubung ke server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center p-4">
      <div className="fixed right-4 top-4 z-30">
        <ThemeToggle className="bg-card/80 backdrop-blur" />
      </div>
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
            <Wallet className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{appName}</h1>
          <p className="text-sm text-muted-foreground">
            Buat akun baru untuk mulai mencatat arus kas Anda
          </p>
        </div>

        <Card className="border-border shadow-lg">
          <CardHeader>
            <CardTitle>Daftar Akun Baru</CardTitle>
            <CardDescription>
              Kategori pemasukan & pengeluaran dasar akan disiapkan otomatis.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {!allowReg ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 space-y-3">
                <p>Pendaftaran mandiri sedang dinonaktifkan oleh administrator. Silakan hubungi admin untuk pembuatan akun baru.</p>
                <Button asChild variant="outline" className="w-full">
                  <Link href="/login">Kembali ke Halaman Login</Link>
                </Button>
              </div>
            ) : (
              <>
                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="name">Nama Lengkap</Label>
                    <Input
                      id="name"
                      placeholder="Nama Anda"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Nomor Telp / WhatsApp (Opsional)</Label>
                    <Input
                      id="phone"
                      placeholder="Contoh: 081234567890"
                      className="tabular-nums"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="address">Alamat (Opsional)</Label>
                    <Input
                      id="address"
                      placeholder="Kota atau alamat lengkap"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="password">Kata Sandi</Label>
                      <Input
                        id="password"
                        type="password"
                        placeholder="Min. 8 karakter"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="confirm">Konfirmasi</Label>
                      <Input
                        id="confirm"
                        type="password"
                        placeholder="Ulangi sandi"
                        value={confirm}
                        onChange={(e) => setConfirm(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                    <span>Buat Akun</span>
                  </Button>
                </form>
              </>
            )}

            <div className="border-t pt-4 text-center text-sm text-muted-foreground">
              Sudah memiliki akun?{' '}
              <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
                Masuk di sini
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
