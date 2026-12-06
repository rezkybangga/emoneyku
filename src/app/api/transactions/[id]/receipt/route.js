import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [rows] = await pool.execute(
    `SELECT id, description, type, amount,
            DATE_FORMAT(transaction_date, '%Y-%m-%d') AS transaction_date,
            receipt_image
     FROM transactions
     WHERE id = ? AND user_id = ?
     LIMIT 1`,
    [Number(params.id), ctx.effectiveUserId]
  );

  if (rows.length === 0) {
    return NextResponse.json({ message: 'Transaksi tidak ditemukan.' }, { status: 404 });
  }

  const row = rows[0];
  return NextResponse.json({
    id: Number(row.id),
    description: row.description,
    type: row.type,
    amount: Number(row.amount),
    transaction_date: row.transaction_date,
    receipt_image: row.receipt_image || null,
  });
}
