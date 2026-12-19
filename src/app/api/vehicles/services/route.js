import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

function parseOptionalInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function sanitizeImageData(val) {
  if (val === null || val === undefined || val === '') return null;
  const str = String(val);
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(str)) {
    throw new Error('Format foto nota harus JPG, PNG, atau WEBP.');
  }
  if (str.length > 3_500_000) {
    throw new Error('Ukuran foto nota terlalu besar setelah kompresi.');
  }
  return str;
}

export async function POST(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const vehicleId = Number(body.vehicle_id);
    const serviceName = String(body.service_name || '').trim();
    const serviceDate = String(body.service_date || '').trim();
    const odometer = parseOptionalInt(body.odometer);
    const workshop = body.workshop ? String(body.workshop).trim() : null;
    const cost = Number(body.cost || 0);
    const notes = body.notes ? String(body.notes).trim() : null;
    let receiptImage = null;
    try {
      receiptImage = sanitizeImageData(body.receipt_image);
    } catch (imgErr) {
      return NextResponse.json({ message: imgErr.message }, { status: 400 });
    }

    if (!vehicleId || !Number.isFinite(vehicleId)) {
      return NextResponse.json({ message: 'Pilih kendaraan terlebih dahulu.' }, { status: 400 });
    }
    if (!serviceName) {
      return NextResponse.json({ message: 'Nama / jenis servis wajib diisi.' }, { status: 400 });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(serviceDate)) {
      return NextResponse.json({ message: 'Tanggal servis tidak valid.' }, { status: 400 });
    }
    if (!Number.isFinite(cost) || cost < 0) {
      return NextResponse.json({ message: 'Biaya servis tidak valid.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [vRows] = await pool.execute(
      'SELECT id, name, current_odometer FROM vehicles WHERE id = ? AND user_id = ? LIMIT 1',
      [vehicleId, ctx.effectiveUserId]
    );
    if (vRows.length === 0) {
      return NextResponse.json({ message: 'Kendaraan tidak ditemukan.' }, { status: 404 });
    }

    const [res] = await pool.execute(
      `INSERT INTO vehicle_service_logs (user_id, vehicle_id, service_name, service_date, odometer, workshop, cost, notes, receipt_image, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [ctx.effectiveUserId, vehicleId, serviceName, serviceDate, odometer, workshop, cost, notes, receiptImage]
    );

    const prevOdo = vRows[0].current_odometer !== null ? Number(vRows[0].current_odometer) : 0;
    if (odometer !== null && odometer > prevOdo) {
      await pool.execute(
        'UPDATE vehicles SET current_odometer = ?, updated_at = UTC_TIMESTAMP() WHERE id = ? AND user_id = ?',
        [odometer, vehicleId, ctx.effectiveUserId]
      );
    }

    return NextResponse.json(
      {
        id: Number(res.insertId),
        message: `Riwayat servis '${serviceName}' untuk ${vRows[0].name} berhasil dicatat.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/vehicles/services error:', err);
    return NextResponse.json({ message: 'Gagal mencatat riwayat servis.' }, { status: 500 });
  }
}
