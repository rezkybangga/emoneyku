import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';

export async function POST(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const currentPassword = String(body.current_password || '');
  const newPassword = String(body.new_password || '');
  const confirmPassword = String(body.confirm_password || '');

  if (!currentPassword || !newPassword) {
    return NextResponse.json(
      { message: 'Kata sandi lama dan kata sandi baru wajib diisi.' },
      { status: 400 }
    );
  }

  if (newPassword.length < 8) {
    return NextResponse.json(
      { message: 'Kata sandi baru minimal 8 karakter.' },
      { status: 400 }
    );
  }

  if (confirmPassword && newPassword !== confirmPassword) {
    return NextResponse.json(
      { message: 'Konfirmasi kata sandi baru tidak cocok.' },
      { status: 400 }
    );
  }

  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT id, password FROM users WHERE id = ? LIMIT 1',
    [sessionUser.id]
  );

  if (rows.length === 0) {
    return NextResponse.json({ message: 'Akun tidak ditemukan.' }, { status: 404 });
  }

  const hash = String(rows[0].password || '').replace(/^\$2y\$/, '$2a$');
  const valid = await bcrypt.compare(currentPassword, hash);
  if (!valid) {
    return NextResponse.json(
      { message: 'Kata sandi lama tidak sesuai.' },
      { status: 422 }
    );
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await pool.execute(
    'UPDATE users SET password = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
    [newHash, sessionUser.id]
  );

  return NextResponse.json({
    message: 'Kata sandi akun Anda berhasil diperbarui.',
  });
}
