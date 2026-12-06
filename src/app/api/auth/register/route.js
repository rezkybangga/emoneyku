import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getPool } from '@/lib/db';
import { createSessionToken, SESSION_COOKIE_NAME, sessionCookieOptions } from '@/lib/auth';
import { provisionDefaultCategories } from '@/lib/seed';
import { ensureExtendedSchema } from '@/lib/schema';
import { getAppSettings } from '@/lib/settings';

export async function POST(request) {
  const pool = getPool();
  await ensureExtendedSchema(pool);
  const settings = await getAppSettings();

  if (!settings.allow_registration) {
    return NextResponse.json(
      { message: 'Pendaftaran mandiri sedang dinonaktifkan oleh admin.' },
      { status: 403 }
    );
  }

  const conn = await pool.getConnection();

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
    const address = body.address ? String(body.address).trim().slice(0, 500) : null;
    const password = String(body.password || '');

    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { message: 'Nama, email valid, dan kata sandi minimal 8 karakter wajib diisi.' },
        { status: 400 }
      );
    }

    const [exists] = await conn.execute('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    if (exists.length > 0) {
      return NextResponse.json({ message: 'Email sudah terdaftar.' }, { status: 422 });
    }

    await conn.beginTransaction();
    const hash = await bcrypt.hash(password, 10);
    const [res] = await conn.execute(
      `INSERT INTO users (name, email, phone, address, role, password, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'user', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [name, email, phone, address, hash]
    );
    const userId = Number(res.insertId);
    await provisionDefaultCategories(conn, userId);
    await conn.commit();

    const token = await createSessionToken({ id: userId, name, email, role: 'user' });
    const response = NextResponse.json(
      { user: { id: userId, name, email, phone: phone || '', address: address || '', role: 'user' } },
      { status: 201 }
    );
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch (err) {
    await conn.rollback();
    console.error('Register error:', err);
    return NextResponse.json({ message: 'Gagal membuat akun.' }, { status: 500 });
  } finally {
    conn.release();
  }
}
