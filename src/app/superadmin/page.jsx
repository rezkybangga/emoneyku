'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  Loader2,
  Phone,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import AppLayout from '@/components/AppLayout';
import { MoneyText } from '@/components/MoneyText';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export default function SuperadminPage() {
  const router = useRouter();
  const [sessionUser, setSessionUser] = useState(null);
  const [targetUser, setTargetUser] = useState(null);
  const [isActingAs, setIsActingAs] = useState(false);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [switchingId, setSwitchingId] = useState(null);
  const [flash, setFlash] = useState({});

  const loadData = useCallback(async () => {
    try {
      const meRes = await fetch('/api/auth/me', { cache: 'no-store' });
      if (meRes.status === 401) {
        router.push('/login');
        return;
      }
      const meJson = await meRes.json();
      setSessionUser(meJson.user);

      if (meJson.user?.role !== 'superadmin') {
        setLoading(false);
        return;
      }

      const res = await fetch('/api/superadmin/users', { cache: 'no-store' });
      const json = await res.json();
      if (res.ok) {
        setUsers(json.users || []);
        setTargetUser(json.targetUser || null);
        setIsActingAs(Boolean(json.isActingAs));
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

  const handleSelectUser = async (userId, redirectDashboard = true) => {
    setSwitchingId(userId ?? 'self');
    try {
      const res = await fetch('/api/superadmin/switch-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFlash({ error: json.message || 'Gagal mengganti konteks data user.' });
        return;
      }
      if (redirectDashboard) {
        router.push('/dashboard');
        router.refresh();
      } else {
        setFlash({ success: json.message });
        await loadData();
      }
    } finally {
      setSwitchingId(null);
    }
  };

  if (loading && !sessionUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
      </div>
    );
  }

  if (sessionUser && sessionUser.role !== 'superadmin') {
    return (
      <AppLayout user={sessionUser} title="Panel Superadmin" subtitle="Akses Ditolak">
        <Card>
          <CardContent className="p-8 text-center space-y-2">
            <ShieldAlert className="mx-auto h-10 w-10 text-rose-500" />
            <p className="font-semibold">Khusus Superadmin</p>
            <p className="text-sm text-muted-foreground">
              Hanya akun dengan role <strong>superadmin</strong> yang dapat membuka menu ini dan memantau data akun lain.
            </p>
          </CardContent>
        </Card>
      </AppLayout>
    );
  }

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role_name.toLowerCase().includes(q) ||
      u.phone.toLowerCase().includes(q)
    );
  });

  const totalPlatformBalance = users.reduce((sum, u) => sum + Number(u.total_balance || 0), 0);

  return (
    <AppLayout
      user={sessionUser}
      targetUser={targetUser}
      isActingAs={isActingAs}
      flash={flash}
      title="Panel Superadmin"
      subtitle="Pilih akun pengguna untuk melihat & mengelola pemasukan, pengeluaran, rekening, dan saldo mereka"
      actions={
        isActingAs && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => handleSelectUser(null, false)}
            disabled={switchingId !== null}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Kembali ke Data Saya</span>
          </Button>
        )
      }
    >
      {/* Ringkasan Platform */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="border-amber-200 bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-md">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription className="text-amber-100 font-medium">Mode Otoritas Tertinggi</CardDescription>
              <Crown className="h-5 w-5 text-amber-100" />
            </div>
            <CardTitle className="text-xl font-bold text-white">Super Administrator</CardTitle>
          </CardHeader>
          <CardContent className="pt-1 text-xs text-amber-100">
            {isActingAs && targetUser
              ? `Sedang memantau: ${targetUser.name} (${targetUser.email})`
              : 'Sedang menggunakan data pribadi Anda'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Akun Terdaftar</CardDescription>
            <CardTitle className="text-2xl font-bold tabular-nums">{users.length} Akun</CardTitle>
          </CardHeader>
          <CardContent className="pt-1 text-xs text-muted-foreground">
            Setiap akun terisolasi datanya masing-masing
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Akumulasi Saldo Semua User</CardDescription>
            <CardTitle className="text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              <MoneyText amount={totalPlatformBalance} />
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-1 text-xs text-muted-foreground">
            Total saldo aktif di seluruh database TiDB Cloud
          </CardContent>
        </Card>
      </div>

      {/* Pencarian */}
      <Card>
        <CardContent className="pt-5 sm:pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Cari nama, email, role, atau nomor WA pengguna..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Daftar Pilihan Akun User */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((u) => (
          <Card
            key={u.id}
            className={cn(
              'flex flex-col justify-between transition-all',
              u.is_selected && 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
            )}
          >
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <CardTitle className="truncate text-base">{u.name}</CardTitle>
                    {u.is_self && (
                      <Badge variant="outline" className="text-[10px]">
                        Akun Anda
                      </Badge>
                    )}
                  </div>
                  <CardDescription className="truncate">{u.email}</CardDescription>
                </div>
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
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="rounded-xl bg-muted/60 border p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Total Saldo Aktif</span>
                  <span className="tabular-nums">{u.account_count} rekening</span>
                </div>
                <p className="text-lg font-bold text-foreground">
                  <MoneyText amount={u.total_balance} />
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {u.transaction_count} transaksi tercatat
                </p>
              </div>

              {u.phone && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                  <Phone className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{u.phone}</span>
                </p>
              )}

              <Button
                type="button"
                variant={u.is_selected ? 'default' : 'outline'}
                className="w-full"
                disabled={switchingId !== null}
                onClick={() => handleSelectUser(u.is_self ? null : u.id, true)}
              >
                {switchingId === (u.is_self ? 'self' : u.id) ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : u.is_selected ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <UserCheck className="h-4 w-4" />
                )}
                <span>
                  {u.is_selected
                    ? 'Aktif — Buka Dasbor'
                    : u.is_self
                      ? 'Masuk ke Data Saya'
                      : 'Pilih Data User Ini'}
                </span>
                {!u.is_selected && <ArrowRight className="h-4 w-4 ml-auto" />}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </AppLayout>
  );
}
