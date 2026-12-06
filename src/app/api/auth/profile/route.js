import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';

export async function PUT(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
  const address = body.address ? String(body.address).trim().slice(0, 500) : null;

  if (!name) {
    return NextResponse.json({ message: 'Nama lengkap wajib diisi.' }, { status: 400 });
  }

  const pool = getPool();
  await pool.execute(
    'UPDATE users SET name = ?, phone = ?, address = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
    [name, phone, address, sessionUser.id]
  );

  return NextResponse.json({
    message: 'Profil akun Anda berhasil diperbarui.',
  });
}
