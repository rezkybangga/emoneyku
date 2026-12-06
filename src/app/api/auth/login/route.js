import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getPool } from '@/lib/db';
import { createSessionToken, SESSION_COOKIE_NAME, sessionCookieOptions } from '@/lib/auth';
import { ensureDemoUser } from '@/lib/seed';
import { ensureExtendedSchema } from '@/lib/schema';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const isDemo = Boolean(body.demo);

    const pool = getPool();
    await ensureExtendedSchema(pool);
    let user;

    if (isDemo || email === 'demo@emoneyku.id') {
      user = await ensureDemoUser(pool);
      if (!isDemo) {
        const valid = await bcrypt.compare(password, user.password.replace(/^\$2y\$/, '$2a$'));
        if (!valid) {
          return NextResponse.json({ message: 'Email atau kata sandi tidak sesuai.' }, { status: 401 });
        }
      }
    } else {
      if (!email || !password) {
        return NextResponse.json({ message: 'Email dan kata sandi wajib diisi.' }, { status: 400 });
      }
      const [rows] = await pool.execute(
        'SELECT id, name, email, phone, address, role, password FROM users WHERE LOWER(email) = ? LIMIT 1',
        [email]
      );
      if (rows.length === 0) {
        return NextResponse.json({ message: 'Email atau kata sandi tidak sesuai.' }, { status: 401 });
      }
      user = rows[0];
      const normalizedHash = String(user.password || '').replace(/^\$2y\$/, '$2a$');
      const valid = await bcrypt.compare(password, normalizedHash);
      if (!valid) {
        return NextResponse.json({ message: 'Email atau kata sandi tidak sesuai.' }, { status: 401 });
      }
    }

    const token = await createSessionToken({
      id: Number(user.id),
      name: user.name,
      email: user.email,
      role: user.role || 'user',
    });

    const response = NextResponse.json({
      user: {
        id: Number(user.id),
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        address: user.address || '',
        role: user.role || 'user',
      },
    });
    response.cookies.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { message: 'Gagal terhubung ke TiDB Cloud. Periksa konfigurasi database Anda.' },
      { status: 500 }
    );
  }
}
