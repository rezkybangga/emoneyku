import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';
import { hashEndpoint } from '@/lib/webpush';

export async function POST(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const endpoint = String(body?.endpoint || '').trim();
    const p256dh = String(body?.keys?.p256dh || '').trim();
    const auth = String(body?.keys?.auth || '').trim();
    const userAgent = String(request.headers.get('user-agent') || '').slice(0, 255) || null;

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json({ message: 'Data subscription notifikasi tidak lengkap.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);
    const endpointHash = hashEndpoint(endpoint);

    await pool.execute(
      `INSERT INTO push_subscriptions (user_id, endpoint, endpoint_hash, p256dh, auth, user_agent, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE
         endpoint = VALUES(endpoint),
         p256dh = VALUES(p256dh),
         auth = VALUES(auth),
         user_agent = VALUES(user_agent),
         updated_at = UTC_TIMESTAMP()`,
      [user.id, endpoint, endpointHash, p256dh, auth, userAgent]
    );

    return NextResponse.json({
      message: 'Notifikasi HP (Web Push PWA) berhasil diaktifkan pada perangkat ini.',
    });
  } catch (err) {
    console.error('POST /api/push/subscribe error:', err);
    return NextResponse.json({ message: 'Gagal menyimpan langganan notifikasi.' }, { status: 500 });
  }
}

export async function DELETE(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json().catch(() => ({}));
    const endpoint = body?.endpoint ? String(body.endpoint).trim() : '';

    const pool = getPool();
    await ensureExtendedSchema(pool);

    if (endpoint) {
      await pool.execute(
        'DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint_hash = ?',
        [user.id, hashEndpoint(endpoint)]
      );
    } else {
      await pool.execute('DELETE FROM push_subscriptions WHERE user_id = ?', [user.id]);
    }

    return NextResponse.json({
      message: 'Notifikasi pada perangkat ini berhasil dinonaktifkan.',
    });
  } catch (err) {
    console.error('DELETE /api/push/subscribe error:', err);
    return NextResponse.json({ message: 'Gagal menonaktifkan notifikasi.' }, { status: 500 });
  }
}
