import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export const SESSION_COOKIE_NAME = 'emoneyku_session';
export const ACT_AS_COOKIE_NAME = 'emoneyku_act_as_user_id';

export function isAdminOrAbove(role) {
  return role === 'admin' || role === 'superadmin';
}

function getSecretKey() {
  const secret =
    process.env.JWT_SECRET ||
    process.env.APP_KEY ||
    'emoneyku-dev-fallback-secret-change-in-production-2026';
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(user) {
  return new SignJWT({
    sub: String(user.id),
    name: user.name,
    email: user.email,
    role: user.role || 'user',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getSecretKey());
}

export async function verifySessionToken(token) {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload?.sub) return null;
    return {
      id: Number(payload.sub),
      name: String(payload.name || ''),
      email: String(payload.email || ''),
      role: String(payload.role || 'user'),
    };
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const decoded = await verifySessionToken(token);
  if (!decoded) return null;

  try {
    const pool = getPool();
    await ensureExtendedSchema(pool);
    const [rows] = await pool.execute(
      'SELECT id, name, email, phone, address, role, avatar_image FROM users WHERE id = ? LIMIT 1',
      [decoded.id]
    );
    if (rows.length === 0) return null;
    const u = rows[0];
    return {
      id: Number(u.id),
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      address: u.address || '',
      role: u.role || 'user',
      avatar_image: u.avatar_image || null,
    };
  } catch {
    return decoded;
  }
}

/**
 * Mengembalikan user yang sedang login (sessionUser) serta effectiveUserId untuk isolasi data.
 * - Untuk semua user biasa / admin / staff: effectiveUserId SELALU sessionUser.id (isolasi ketat per akun).
 * - Khusus role 'superadmin': dapat memilih melihat/mengelola data user lain melalui cookie ACT_AS_COOKIE_NAME.
 */
export async function getEffectiveContext() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) return null;

  if (sessionUser.role !== 'superadmin') {
    return {
      sessionUser,
      effectiveUserId: sessionUser.id,
      targetUser: null,
      isActingAs: false,
    };
  }

  const cookieStore = cookies();
  const rawActAs = cookieStore.get(ACT_AS_COOKIE_NAME)?.value;
  const actAsId = rawActAs && /^\d+$/.test(rawActAs) ? Number(rawActAs) : null;

  if (!actAsId || actAsId === sessionUser.id) {
    return {
      sessionUser,
      effectiveUserId: sessionUser.id,
      targetUser: null,
      isActingAs: false,
    };
  }

  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      'SELECT id, name, email, role FROM users WHERE id = ? LIMIT 1',
      [actAsId]
    );
    if (rows.length === 0) {
      return {
        sessionUser,
        effectiveUserId: sessionUser.id,
        targetUser: null,
        isActingAs: false,
      };
    }

    const target = rows[0];
    return {
      sessionUser,
      effectiveUserId: Number(target.id),
      targetUser: {
        id: Number(target.id),
        name: target.name,
        email: target.email,
        role: target.role || 'user',
      },
      isActingAs: true,
    };
  } catch {
    return {
      sessionUser,
      effectiveUserId: sessionUser.id,
      targetUser: null,
      isActingAs: false,
    };
  }
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  };
}
