import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { getVapidConfig } from '@/lib/webpush';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const pool = getPool();
    const { publicKey } = await getVapidConfig(pool);

    const [rows] = await pool.execute(
      'SELECT COUNT(*) AS cnt FROM push_subscriptions WHERE user_id = ?',
      [user.id]
    );

    return NextResponse.json({
      publicKey,
      subscribedCount: Number(rows[0]?.cnt || 0),
    });
  } catch (err) {
    console.error('GET /api/push/public-key error:', err);
    return NextResponse.json({ message: 'Gagal memuat konfigurasi notifikasi.' }, { status: 500 });
  }
}
