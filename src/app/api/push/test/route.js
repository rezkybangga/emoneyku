import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { sendWebPushToUser } from '@/lib/webpush';

export async function POST() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const pool = getPool();
    const result = await sendWebPushToUser(pool, user.id, {
      title: 'emoneyku — Notifikasi Aktif!',
      body: 'Mantap! Pengingat jadwal Plan Servis Kendaraan siap dikirim ke HP Anda.',
      url: '/vehicles',
      tag: 'emoneyku-test',
    });

    if (result.totalDevices === 0) {
      return NextResponse.json(
        { message: 'Belum ada perangkat yang terdaftar. Klik "Aktifkan Notifikasi" terlebih dahulu.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      message: `Notifikasi tes berhasil dikirim ke ${result.sent} perangkat.`,
      ...result,
    });
  } catch (err) {
    console.error('POST /api/push/test error:', err);
    return NextResponse.json({ message: 'Gagal mengirim notifikasi tes.' }, { status: 500 });
  }
}
