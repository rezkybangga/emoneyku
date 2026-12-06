import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { deleteTransactionAtomic, LedgerError, updateTransactionAtomic } from '@/lib/ledger';

export async function PUT(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const receiptPayload = Object.prototype.hasOwnProperty.call(body, 'receipt_image')
      ? body.receipt_image
      : undefined;

    await updateTransactionAtomic({
      transactionId: Number(params.id),
      userId: ctx.effectiveUserId,
      accountId: Number(body.account_id),
      toAccountId: body.to_account_id ? Number(body.to_account_id) : null,
      categoryId: body.category_id ? Number(body.category_id) : null,
      type: String(body.type || 'expense'),
      amount: Number(body.amount),
      description: String(body.description || ''),
      notes: body.notes ? String(body.notes) : null,
      receiptImage: receiptPayload,
      transactionDate: String(body.transaction_date || new Date().toISOString().slice(0, 10)),
    });

    return NextResponse.json({
      message: 'Transaksi berhasil diperbarui dan saldo rekening telah disesuaikan secara atomik.',
    });
  } catch (err) {
    if (err instanceof LedgerError) {
      return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
    }
    console.error('Update transaction error:', err);
    return NextResponse.json({ message: 'Gagal memperbarui transaksi.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    await deleteTransactionAtomic(Number(params.id), ctx.effectiveUserId);
    return NextResponse.json({
      message: 'Transaksi berhasil dihapus dan saldo rekening telah disesuaikan.',
    });
  } catch (err) {
    if (err instanceof LedgerError) {
      return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
    }
    console.error('Delete transaction error:', err);
    return NextResponse.json({ message: 'Gagal menghapus transaksi.' }, { status: 500 });
  }
}
