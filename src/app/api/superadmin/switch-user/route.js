import { NextResponse } from 'next/server';
import { ACT_AS_COOKIE_NAME, getSessionUser, sessionCookieOptions } from '@/lib/auth';
import { getPool } from '@/lib/db';

export async function POST(request) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  if (sessionUser.role !== 'superadmin') {
    return NextResponse.json(
      { message: 'Hanya Superadmin yang dapat memilih data user lain.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const rawUserId = body?.user_id;

  if (!rawUserId || Number(rawUserId) === sessionUser.id) {
    const response = NextResponse.json({
      effectiveUserId: sessionUser.id,
      targetUser: null,
      isActingAs: false,
      message: 'Kembali menggunakan data pribadi Superadmin.',
    });
    response.cookies.set(ACT_AS_COOKIE_NAME, '', { httpOnly: true, path: '/', maxAge: 0 });
    return response;
  }

  const targetId = Number(rawUserId);
  const pool = getPool();
  const [rows] = await pool.execute(
    'SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1',
    [targetId]
  );

  if (rows.length === 0) {
    return NextResponse.json({ message: 'User tidak ditemukan.' }, { status: 404 });
  }

  const target = rows[0];
  const response = NextResponse.json({
    effectiveUserId: Number(target.id),
    targetUser: {
      id: Number(target.id),
      name: target.name,
      email: target.email,
      role: target.role || 'user',
    },
    isActingAs: true,
    message: `Berhasil beralih ke data milik ${target.name} (${target.email}).`,
  });

  response.cookies.set(ACT_AS_COOKIE_NAME, String(target.id), sessionCookieOptions());
  return response;
}
