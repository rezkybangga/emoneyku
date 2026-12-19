import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export async function PUT(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const body = await request.json();
  const name = String(body.name || '').trim();
  const type = String(body.type || 'bank');

  if (!name || !['bank', 'ewallet', 'cash', 'card', 'investment'].includes(type)) {
    return NextResponse.json({ message: 'Data rekening tidak valid.' }, { status: 400 });
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);
  const [res] = await pool.execute(
    `UPDATE accounts
     SET name = ?, type = ?, institution = ?, account_number = ?, account_holder = ?, is_active = ?, color = ?, updated_at = UTC_TIMESTAMP()
     WHERE id = ? AND user_id = ?`,
    [
      name,
      type,
      body.institution ? String(body.institution).trim() : null,
      body.account_number ? String(body.account_number).trim() : null,
      body.account_holder ? String(body.account_holder).trim() : null,
      body.is_active === false ? 0 : 1,
      body.color || 'emerald',
      id,
      ctx.effectiveUserId,
    ]
  );

  if (res.affectedRows === 0) {
    return NextResponse.json({ message: 'Rekening tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ message: `Data rekening '${name}' berhasil diperbarui.` });
}

export async function DELETE(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const pool = getPool();

  const [accRows] = await pool.execute(
    'SELECT id, name, balance FROM accounts WHERE id = ? AND user_id = ? LIMIT 1',
    [id, ctx.effectiveUserId]
  );
  if (accRows.length === 0) {
    return NextResponse.json({ message: 'Rekening tidak ditemukan.' }, { status: 404 });
  }

  const [txRows] = await pool.execute(
    'SELECT id FROM transactions WHERE user_id = ? AND (account_id = ? OR to_account_id = ?) LIMIT 1',
    [ctx.effectiveUserId, id, id]
  );
  if (txRows.length > 0 || Number(accRows[0].balance) > 0) {
    return NextResponse.json(
      { message: 'Rekening yang sudah memiliki riwayat transaksi atau saldo tidak dapat dihapus. Nonaktifkan saja.' },
      { status: 422 }
    );
  }

  await pool.execute('DELETE FROM accounts WHERE id = ? AND user_id = ?', [id, ctx.effectiveUserId]);
  return NextResponse.json({ message: `Rekening '${accRows[0].name}' berhasil dihapus.` });
}
