import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';
import { provisionDefaultCategories } from '@/lib/seed';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(user.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat mengakses manajemen user.' }, { status: 403 });
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const isSuperadmin = user.role === 'superadmin';
  const userWhere = isSuperadmin ? '' : "WHERE u.role <> 'superadmin'";
  const roleWhere = isSuperadmin ? '' : "WHERE r.slug <> 'superadmin'";

  const [users] = await pool.execute(
    `SELECT u.id, u.name, u.email, u.phone, u.address, u.role, u.created_at,
            r.name AS role_name
     FROM users u
     LEFT JOIN roles r ON r.slug = u.role
     ${userWhere}
     ORDER BY u.id ASC`
  );

  const [roles] = await pool.execute(
    `SELECT r.id, r.slug, r.name, r.description, r.is_system,
            COUNT(u.id) AS users_count
     FROM roles r
     LEFT JOIN users u ON u.role = r.slug
     ${roleWhere}
     GROUP BY r.id, r.slug, r.name, r.description, r.is_system
     ORDER BY r.is_system DESC, r.id ASC`
  );

  return NextResponse.json({
    users: users.map((u) => ({
      ...u,
      id: Number(u.id),
      phone: u.phone || '',
      address: u.address || '',
      role: u.role || 'user',
      role_name: u.role_name || u.role || 'user',
    })),
    roles: roles.map((r) => ({
      ...r,
      id: Number(r.id),
      is_system: Boolean(r.is_system),
      users_count: Number(r.users_count || 0),
    })),
  });
}

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(user.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat menambah user.' }, { status: 403 });
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);
  const conn = await pool.getConnection();

  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = body.phone ? String(body.phone).trim().slice(0, 40) : null;
    const address = body.address ? String(body.address).trim().slice(0, 500) : null;
    const roleSlug = String(body.role || 'user').trim().toLowerCase();
    const password = String(body.password || '');

    if (!name || !email || password.length < 8) {
      return NextResponse.json(
        { message: 'Nama, email valid, dan kata sandi minimal 8 karakter wajib diisi.' },
        { status: 400 }
      );
    }

    if (roleSlug === 'superadmin' && user.role !== 'superadmin') {
      return NextResponse.json(
        { message: 'Hanya Superadmin yang dapat membuat user dengan role Superadmin.' },
        { status: 403 }
      );
    }

    const [roleRows] = await conn.execute('SELECT slug FROM roles WHERE slug = ? LIMIT 1', [roleSlug]);
    if (roleRows.length === 0) {
      return NextResponse.json({ message: 'Role yang dipilih tidak valid.' }, { status: 400 });
    }

    const [exists] = await conn.execute('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
    if (exists.length > 0) {
      return NextResponse.json({ message: 'Email sudah terdaftar.' }, { status: 422 });
    }

    await conn.beginTransaction();
    const hash = await bcrypt.hash(password, 10);
    const [res] = await conn.execute(
      `INSERT INTO users (name, email, phone, address, role, password, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [name, email, phone, address, roleSlug, hash]
    );
    const newUserId = Number(res.insertId);
    await provisionDefaultCategories(conn, newUserId);
    await conn.commit();

    return NextResponse.json({ message: `User '${name}' berhasil ditambahkan.` }, { status: 201 });
  } catch (err) {
    await conn.rollback();
    console.error('Create user error:', err);
    return NextResponse.json({ message: 'Gagal menambahkan user.' }, { status: 500 });
  } finally {
    conn.release();
  }
}
