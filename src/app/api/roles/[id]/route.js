import { NextResponse } from 'next/server';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export async function DELETE(_request, { params }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(user.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat menghapus role.' }, { status: 403 });
  }

  const id = Number(params.id);
  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [rows] = await pool.execute('SELECT id, slug, name, is_system FROM roles WHERE id = ? LIMIT 1', [id]);
  if (rows.length === 0) {
    return NextResponse.json({ message: 'Role tidak ditemukan.' }, { status: 404 });
  }
  if (rows[0].is_system) {
    return NextResponse.json({ message: 'Role sistem bawaan tidak dapat dihapus.' }, { status: 422 });
  }

  const [used] = await pool.execute('SELECT id FROM users WHERE role = ? LIMIT 1', [rows[0].slug]);
  if (used.length > 0) {
    return NextResponse.json(
      { message: 'Role masih digunakan oleh user. Ubah role user terkait terlebih dahulu.' },
      { status: 422 }
    );
  }

  await pool.execute('DELETE FROM roles WHERE id = ?', [id]);
  return NextResponse.json({ message: `Role '${rows[0].name}' berhasil dihapus.` });
}
