import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';

export async function PUT(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const body = await request.json();
  const name = String(body.name || '').trim();
  const type = String(body.type || 'expense');

  if (!name || !['income', 'expense'].includes(type)) {
    return NextResponse.json({ message: 'Nama dan tipe kategori wajib valid.' }, { status: 400 });
  }

  const pool = getPool();
  const [dup] = await pool.execute(
    'SELECT id FROM categories WHERE user_id = ? AND id <> ? AND LOWER(name) = ? AND type = ? LIMIT 1',
    [ctx.effectiveUserId, id, name.toLowerCase(), type]
  );
  if (dup.length > 0) {
    return NextResponse.json({ message: 'Kategori lain dengan nama dan tipe tersebut sudah ada.' }, { status: 422 });
  }

  const [res] = await pool.execute(
    `UPDATE categories
     SET name = ?, type = ?, color = ?, description = ?, updated_at = UTC_TIMESTAMP()
     WHERE id = ? AND user_id = ?`,
    [name, type, body.color || 'emerald', body.description ? String(body.description).trim() : null, id, ctx.effectiveUserId]
  );

  if (res.affectedRows === 0) {
    return NextResponse.json({ message: 'Kategori tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ message: `Kategori '${name}' berhasil diperbarui.` });
}

export async function DELETE(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const pool = getPool();

  const [used] = await pool.execute(
    'SELECT id FROM transactions WHERE user_id = ? AND category_id = ? LIMIT 1',
    [ctx.effectiveUserId, id]
  );
  if (used.length > 0) {
    return NextResponse.json(
      { message: 'Kategori masih dipakai oleh riwayat transaksi dan tidak dapat dihapus.' },
      { status: 422 }
    );
  }

  const [res] = await pool.execute('DELETE FROM categories WHERE id = ? AND user_id = ?', [id, ctx.effectiveUserId]);
  if (res.affectedRows === 0) {
    return NextResponse.json({ message: 'Kategori tidak ditemukan.' }, { status: 404 });
  }

  return NextResponse.json({ message: 'Kategori berhasil dihapus.' });
}
