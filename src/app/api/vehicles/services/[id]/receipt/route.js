import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const id = Number(params.id);
    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [rows] = await pool.execute(
      'SELECT id, service_name, receipt_image FROM vehicle_service_logs WHERE id = ? AND user_id = ? LIMIT 1',
      [id, ctx.effectiveUserId]
    );

    if (rows.length === 0) {
      return NextResponse.json({ message: 'Riwayat servis tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({
      id: Number(rows[0].id),
      service_name: rows[0].service_name,
      receipt_image: rows[0].receipt_image || null,
    });
  } catch (err) {
    console.error('GET /api/vehicles/services/[id]/receipt error:', err);
    return NextResponse.json({ message: 'Gagal memuat foto nota servis.' }, { status: 500 });
  }
}
