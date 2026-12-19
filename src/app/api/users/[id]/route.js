import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

function sanitizeAvatarImage(val) {
  if (val === null || val === '') return null;
  const str = String(val);
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(str)) {
    throw new Error('Format foto profil harus JPG, PNG, atau WEBP.');
  }
  if (str.length > 3_500_000) {
    throw new Error('Ukuran foto profil terlalu besar setelah kompresi.');
  }
  return str;
}

export async function PUT(request, { params }) {
  const currentUser = await getSessionUser();
  if (!currentUser) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(currentUser.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat mengubah data user.' }, { status: 403 });
  }

  const targetId = Number(params.id);
  const body = await request.json();
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
  const address = body.address ? String(body.address).trim().slice(0, 500) : null;
  const roleSlug = String(body.role || 'user').trim().toLowerCase();
  const password = body.password ? String(body.password) : '';

  if (!name || !email) {
    return NextResponse.json({ message: 'Nama dan email wajib diisi.' }, { status: 400 });
  }
  if (password && password.length < 8) {
    return NextResponse.json({ message: 'Kata sandi baru minimal 8 karakter.' }, { status: 400 });
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [targetRows] = await pool.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [targetId]);
  if (targetRows.length === 0) {
    return NextResponse.json({ message: 'User tidak ditemukan.' }, { status: 404 });
  }

  const targetCurrentRole = targetRows[0].role;
  if (currentUser.role !== 'superadmin' && (targetCurrentRole === 'superadmin' || roleSlug === 'superadmin')) {
    return NextResponse.json(
      { message: 'Administrator tidak memiliki wewenang mengubah atau menetapkan role Superadmin.' },
      { status: 403 }
    );
  }

  if (targetId === currentUser.id && roleSlug !== currentUser.role) {
    return NextResponse.json({ message: 'Anda tidak dapat menurunkan role akun Anda sendiri.' }, { status: 422 });
  }

  const [roleRows] = await pool.execute('SELECT slug FROM roles WHERE slug = ? LIMIT 1', [roleSlug]);
  if (roleRows.length === 0) {
    return NextResponse.json({ message: 'Role tidak valid.' }, { status: 400 });
  }

  const [dup] = await pool.execute(
    'SELECT id FROM users WHERE LOWER(email) = ? AND id <> ? LIMIT 1',
    [email, targetId]
  );
  if (dup.length > 0) {
    return NextResponse.json({ message: 'Email sudah digunakan oleh user lain.' }, { status: 422 });
  }

  const hasAvatarField = Object.prototype.hasOwnProperty.call(body, 'avatar_image');
  let avatarImage = null;
  if (hasAvatarField) {
    try {
      avatarImage = sanitizeAvatarImage(body.avatar_image);
    } catch (imgErr) {
      return NextResponse.json({ message: imgErr.message }, { status: 400 });
    }
  }

  if (password && hasAvatarField) {
    const hash = await bcrypt.hash(password, 10);
    await pool.execute(
      `UPDATE users SET name = ?, email = ?, phone = ?, address = ?, role = ?, avatar_image = ?, password = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [name, email, phone, address, roleSlug, avatarImage, hash, targetId]
    );
  } else if (password) {
    const hash = await bcrypt.hash(password, 10);
    await pool.execute(
      `UPDATE users SET name = ?, email = ?, phone = ?, address = ?, role = ?, password = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [name, email, phone, address, roleSlug, hash, targetId]
    );
  } else if (hasAvatarField) {
    await pool.execute(
      `UPDATE users SET name = ?, email = ?, phone = ?, address = ?, role = ?, avatar_image = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [name, email, phone, address, roleSlug, avatarImage, targetId]
    );
  } else {
    await pool.execute(
      `UPDATE users SET name = ?, email = ?, phone = ?, address = ?, role = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ?`,
      [name, email, phone, address, roleSlug, targetId]
    );
  }

  return NextResponse.json({ message: `Data user '${name}' berhasil diperbarui.` });
}

export async function DELETE(_request, { params }) {
  const currentUser = await getSessionUser();
  if (!currentUser) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(currentUser.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat menghapus user.' }, { status: 403 });
  }

  const targetId = Number(params.id);
  if (targetId === currentUser.id) {
    return NextResponse.json({ message: 'Anda tidak dapat menghapus akun Anda sendiri yang sedang login.' }, { status: 422 });
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [targetRows] = await pool.execute('SELECT id, role FROM users WHERE id = ? LIMIT 1', [targetId]);
  if (targetRows.length === 0) {
    return NextResponse.json({ message: 'User tidak ditemukan.' }, { status: 404 });
  }

  if (currentUser.role !== 'superadmin' && targetRows[0].role === 'superadmin') {
    return NextResponse.json(
      { message: 'Administrator tidak dapat menghapus akun Superadmin.' },
      { status: 403 }
    );
  }

  await pool.execute('DELETE FROM users WHERE id = ?', [targetId]);
  return NextResponse.json({ message: 'User berhasil dihapus.' });
}
