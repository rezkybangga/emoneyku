import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { LedgerError, reverseTransactionAtomic } from '@/lib/ledger';

export async function POST(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    let reason = null;
    try {
      const body = await request.json();
      reason = body?.reason || null;
    } catch {
      reason = null;
    }

    const result = await reverseTransactionAtomic(Number(params.id), ctx.effectiveUserId, reason);
    return NextResponse.json({
      ...result,
      message: 'Transaksi berhasil dibatalkan (reversal) dan saldo telah dikembalikan.',
    });
  } catch (err) {
    if (err instanceof LedgerError) {
      return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
    }
    console.error('Reverse transaction error:', err);
    return NextResponse.json({ message: 'Gagal membatalkan transaksi.' }, { status: 500 });
  }
}
