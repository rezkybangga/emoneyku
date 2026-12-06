import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT c.id, c.name, c.type, c.icon, c.color, c.description, c.is_default,
            COUNT(t.id) AS transactions_count
     FROM categories c
     LEFT JOIN transactions t ON t.category_id = c.id AND t.status = 'posted'
     WHERE c.user_id = ?
     GROUP BY c.id, c.name, c.type, c.icon, c.color, c.description, c.is_default
     ORDER BY c.type ASC, c.name ASC`,
    [ctx.effectiveUserId]
  );

  return NextResponse.json({
    categories: rows.map((c) => ({
      ...c,
      id: Number(c.id),
      is_default: Boolean(c.is_default),
      transactions_count: Number(c.transactions_count || 0),
    })),
  });
}

export async function POST(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const name = String(body.name || '').trim();
  const type = String(body.type || 'expense');

  if (!name || !['income', 'expense'].includes(type)) {
    return NextResponse.json({ message: 'Nama dan tipe kategori wajib valid.' }, { status: 400 });
  }

  const pool = getPool();
  const [exists] = await pool.execute(
    'SELECT id FROM categories WHERE user_id = ? AND LOWER(name) = ? AND type = ? LIMIT 1',
    [ctx.effectiveUserId, name.toLowerCase(), type]
  );
  if (exists.length > 0) {
    return NextResponse.json({ message: 'Kategori dengan nama dan tipe tersebut sudah ada.' }, { status: 422 });
  }

  const color = body.color || (type === 'income' ? 'emerald' : 'rose');
  await pool.execute(
    `INSERT INTO categories (user_id, name, type, icon, color, description, is_default, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
    [ctx.effectiveUserId, name, type, body.icon || 'wallet', color, body.description ? String(body.description).trim() : null]
  );

  return NextResponse.json({ message: `Kategori '${name}' berhasil ditambahkan.` }, { status: 201 });
}
