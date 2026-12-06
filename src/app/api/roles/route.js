import { NextResponse } from 'next/server';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const roleWhere = user.role === 'superadmin' ? '' : "WHERE r.slug <> 'superadmin'";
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
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat membuat role baru.' }, { status: 403 });
  }

  const body = await request.json();
  const name = String(body.name || '').trim();
  const rawSlug = String(body.slug || name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const description = body.description ? String(body.description).trim().slice(0, 255) : null;

  if (!name || !rawSlug) {
    return NextResponse.json({ message: 'Nama role wajib diisi.' }, { status: 400 });
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [exists] = await pool.execute('SELECT id FROM roles WHERE slug = ? LIMIT 1', [rawSlug]);
  if (exists.length > 0) {
    return NextResponse.json({ message: `Role '${rawSlug}' sudah ada.` }, { status: 422 });
  }

  const [res] = await pool.execute(
    `INSERT INTO roles (slug, name, description, is_system, created_at, updated_at)
     VALUES (?, ?, ?, 0, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
    [rawSlug, name.slice(0, 100), description]
  );

  return NextResponse.json(
    {
      role: { id: Number(res.insertId), slug: rawSlug, name, description, is_system: false, users_count: 0 },
      message: `Role baru '${name}' (${rawSlug}) berhasil dibuat.`,
    },
    { status: 201 }
  );
}
