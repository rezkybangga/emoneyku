import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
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
  await ensureExtendedSchema(pool);

  const hasAvatarField = Object.prototype.hasOwnProperty.call(body, 'avatar_image');
  let avatarImage = null;
  if (hasAvatarField) {
    try {
      avatarImage = sanitizeAvatarImage(body.avatar_image);
    } catch (imgErr) {
      return NextResponse.json({ message: imgErr.message }, { status: 400 });
    }
  }

  if (hasAvatarField) {
    await pool.execute(
      'UPDATE users SET name = ?, phone = ?, address = ?, avatar_image = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
      [name, phone, address, avatarImage, sessionUser.id]
    );
  } else {
    await pool.execute(
      'UPDATE users SET name = ?, phone = ?, address = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?',
      [name, phone, address, sessionUser.id]
    );
  }

  return NextResponse.json({
    message: 'Profil akun Anda berhasil diperbarui.',
  });
}
