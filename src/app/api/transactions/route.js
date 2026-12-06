import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { LedgerError, recordTransactionAtomic } from '@/lib/ledger';
import { ensureExtendedSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') || 'all';
  const accountId = searchParams.get('account_id') || 'all';
  const search = (searchParams.get('search') || '').trim().toLowerCase();

  let where = 't.user_id = ?';
  const params = [ctx.effectiveUserId];

  if (type !== 'all') {
    where += ' AND t.type = ?';
    params.push(type);
  }

  if (accountId !== 'all' && /^\d+$/.test(accountId)) {
    const acc = Number(accountId);
    where += ' AND (t.account_id = ? OR t.to_account_id = ?)';
    params.push(acc, acc);
  }

  if (search) {
    where += " AND (LOWER(t.description) LIKE ? OR LOWER(COALESCE(t.notes, '')) LIKE ?)";
    params.push(`%${search}%`, `%${search}%`);
  }

  const [rows] = await pool.execute(
    `SELECT t.id, t.account_id, t.to_account_id, t.category_id, t.type, t.amount,
            t.description, t.notes,
            CASE WHEN t.receipt_image IS NOT NULL AND t.receipt_image <> '' THEN 1 ELSE 0 END AS has_receipt,
            DATE_FORMAT(t.transaction_date, '%Y-%m-%d') AS transaction_date,
            t.status,
            a.name AS account_name,
            ta.name AS to_account_name,
            c.name AS category_name
     FROM transactions t
     LEFT JOIN accounts a ON t.account_id = a.id
     LEFT JOIN accounts ta ON t.to_account_id = ta.id
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE ${where}
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT 100`,
    params
  );

  const [accounts] = await pool.execute(
    'SELECT id, name, type, balance, is_active, color FROM accounts WHERE user_id = ? ORDER BY is_active DESC, name ASC',
    [ctx.effectiveUserId]
  );

  const [categories] = await pool.execute(
    'SELECT id, name, type, icon, color FROM categories WHERE user_id = ? ORDER BY type ASC, name ASC',
    [ctx.effectiveUserId]
  );

  return NextResponse.json({
    transactions: rows.map((t) => ({
      ...t,
      id: Number(t.id),
      amount: Number(t.amount),
      has_receipt: Boolean(t.has_receipt),
    })),
    accounts: accounts.map((a) => ({
      ...a,
      id: Number(a.id),
      balance: Number(a.balance),
      is_active: Boolean(a.is_active),
    })),
    categories: categories.map((c) => ({ ...c, id: Number(c.id) })),
  });
}

export async function POST(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const result = await recordTransactionAtomic({
      userId: ctx.effectiveUserId,
      accountId: Number(body.account_id),
      toAccountId: body.to_account_id ? Number(body.to_account_id) : null,
      categoryId: body.category_id ? Number(body.category_id) : null,
      type: String(body.type || 'expense'),
      amount: Number(body.amount),
      description: String(body.description || ''),
      notes: body.notes ? String(body.notes) : null,
      receiptImage: body.receipt_image || null,
      transactionDate: String(body.transaction_date || new Date().toISOString().slice(0, 10)),
      idempotencyKey: body.idempotency_key || null,
    });

    const labelMap = {
      income: 'Pemasukan',
      expense: 'Pengeluaran',
      transfer: 'Transfer antar rekening',
    };

    return NextResponse.json(
      {
        ...result,
        message: `${labelMap[body.type] || 'Transaksi'} berhasil dicatat dan saldo diperbarui secara atomik.`,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof LedgerError) {
      return NextResponse.json({ message: err.message, code: err.code }, { status: err.status });
    }
    console.error('Transaction error:', err);
    return NextResponse.json({ message: 'Gagal mencatat transaksi.' }, { status: 500 });
  }
}
