import { Head, Link, useForm } from '@inertiajs/react';
import { Loader2, Lock, ShieldCheck, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function Login() {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: true,
    });

    const submit = (e) => {
        e.preventDefault();
        post('/login');
    };

    const fillDemo = () => {
        setData({
            email: 'demo@emoneyku.id',
            password: 'password123',
            remember: true,
        });
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/40 to-slate-100 flex items-center justify-center p-4">
            <Head title="Masuk" />

            <div className="w-full max-w-md space-y-6">
                {/* Brand */}
                <div className="flex flex-col items-center text-center space-y-2">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-md">
                        <Wallet className="h-6 w-6" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-900">emoneyku</h1>
                    <p className="text-sm text-muted-foreground">
                        Manajemen arus kas & ledger keuangan presisi tinggi
                    </p>
                </div>

                <Card className="border-slate-200/80 shadow-lg">
                    <CardHeader>
                        <CardTitle>Masuk ke Akun</CardTitle>
                        <CardDescription>
                            Kelola rekening, kategori, saldo, dan catatan keluar masuk Anda.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={submit} className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="email">Email</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    placeholder="nama@email.com"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    required
                                />
                                {errors.email && <p className="text-xs text-rose-600">{errors.email}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="password">Kata Sandi</Label>
                                <Input
                                    id="password"
                                    type="password"
                                    autoComplete="current-password"
                                    placeholder="••••••••"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    required
                                />
                                {errors.password && <p className="text-xs text-rose-600">{errors.password}</p>}
                            </div>

                            <div className="flex items-center justify-between text-xs">
                                <label className="flex items-center gap-2 text-slate-600 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                                        checked={data.remember}
                                        onChange={(e) => setData('remember', e.target.checked)}
                                    />
                                    <span>Ingat sesi saya</span>
                                </label>

                                <button
                                    type="button"
                                    onClick={fillDemo}
                                    className="font-medium text-emerald-700 hover:underline"
                                >
                                    Isi Akun Demo
                                </button>
                            </div>

                            <Button type="submit" className="w-full" disabled={processing}>
                                {processing ? (
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                    <Lock className="h-4 w-4" />
                                )}
                                <span>Masuk</span>
                            </Button>
                        </form>

                        <div className="mt-5 border-t pt-4 text-center text-sm text-muted-foreground">
                            Belum punya akun?{' '}
                            <Link href="/register" className="font-semibold text-emerald-700 hover:underline">
                                Daftar sekarang
                            </Link>
                        </div>
                    </CardContent>
                </Card>

                <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span>PostgreSQL Row-Level Locking • Rust Axum Ledger Engine</span>
                </div>
            </div>
        </div>
    );
}
