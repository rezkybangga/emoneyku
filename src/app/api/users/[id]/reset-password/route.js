import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export async function POST(request, { params }) {
  const currentUser = await getSessionUser();
  if (!currentUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  if (!isAdminOrAbove(currentUser.role)) {
    return NextResponse.json(
      { message: 'Hanya Superadmin atau Administrator yang dapat mereset kata sandi user lain.' },
      { status: 403 }
    );
  }

  const targetId = Number(params.id);
  const body = await request.json().catch(() => ({}));
  const newPassword = String(body.new_password || '');
  const confirmPassword = String(body.confirm_password || '');

  if (newPassword.length < 8) {
    return NextResponse.json(
      { message: 'Kata sandi baru minimal 8 karakter.' },
      { status: 400 }
    );
  }

  if (confirmPassword && newPassword !== confirmPassword) {
    return NextResponse.json(
      { message: 'Konfirmasi kata sandi tidak cocok.' },
      { status: 400 }
    );
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [rows] = await pool.execute(
    'SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1',
    [targetId]
  );
  if (rows.length === 0) {
    return NextResponse.json({ message: 'User tidak ditemukan.' }, { status: 404 });
  }

  const target = rows[0];
  if (currentUser.role !== 'superadmin' && target.role === 'superadmin') {
    return NextResponse.json(
      { message: 'Administrator tidak memiliki akses untuk mereset kata sandi akun Superadmin.' },
      { status: 403 }
    );
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await pool.execute(
    'UPDATE users SET password = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
    [hash, targetId]
  );

  return NextResponse.json({
    message: `Kata sandi untuk ${target.name} (${target.email}) berhasil direset.`,
  });
}
