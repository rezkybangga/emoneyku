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
  if (val === null || val === '') return null;
  const str = String(val);
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(str)) {
    throw new Error('Format foto nota harus JPG, PNG, atau WEBP.');
  }
  if (str.length > 3_500_000) {
    throw new Error('Ukuran foto nota terlalu besar setelah kompresi.');
  }
  return str;
}

export async function PUT(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const id = Number(params.id);
    const body = await request.json();
    const vehicleId = Number(body.vehicle_id);
    const serviceName = String(body.service_name || '').trim();
    const serviceDate = String(body.service_date || '').trim();
    const odometer = parseOptionalInt(body.odometer);
    const workshop = body.workshop ? String(body.workshop).trim() : null;
    const cost = Number(body.cost || 0);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!vehicleId || !serviceName || !/^\d{4}-\d{2}-\d{2}$/.test(serviceDate) || !Number.isFinite(cost) || cost < 0) {
      return NextResponse.json({ message: 'Data riwayat servis tidak valid.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [vRows] = await pool.execute(
      'SELECT id, current_odometer FROM vehicles WHERE id = ? AND user_id = ? LIMIT 1',
      [vehicleId, ctx.effectiveUserId]
    );
    if (vRows.length === 0) {
      return NextResponse.json({ message: 'Kendaraan tidak ditemukan.' }, { status: 404 });
    }

    const hasReceiptField = Object.prototype.hasOwnProperty.call(body, 'receipt_image');
    let receiptImage = null;
    if (hasReceiptField) {
      try {
        receiptImage = sanitizeImageData(body.receipt_image);
      } catch (imgErr) {
        return NextResponse.json({ message: imgErr.message }, { status: 400 });
      }
    }

    const [res] = hasReceiptField
      ? await pool.execute(
          `UPDATE vehicle_service_logs
           SET vehicle_id = ?, service_name = ?, service_date = ?, odometer = ?, workshop = ?, cost = ?, notes = ?, receipt_image = ?, updated_at = UTC_TIMESTAMP()
           WHERE id = ? AND user_id = ?`,
          [vehicleId, serviceName, serviceDate, odometer, workshop, cost, notes, receiptImage, id, ctx.effectiveUserId]
        )
      : await pool.execute(
          `UPDATE vehicle_service_logs
           SET vehicle_id = ?, service_name = ?, service_date = ?, odometer = ?, workshop = ?, cost = ?, notes = ?, updated_at = UTC_TIMESTAMP()
           WHERE id = ? AND user_id = ?`,
          [vehicleId, serviceName, serviceDate, odometer, workshop, cost, notes, id, ctx.effectiveUserId]
        );

    if (res.affectedRows === 0) {
      return NextResponse.json({ message: 'Riwayat servis tidak ditemukan.' }, { status: 404 });
    }

    const prevOdo = vRows[0].current_odometer !== null ? Number(vRows[0].current_odometer) : 0;
    if (odometer !== null && odometer > prevOdo) {
      await pool.execute(
        'UPDATE vehicles SET current_odometer = ?, updated_at = UTC_TIMESTAMP() WHERE id = ? AND user_id = ?',
        [odometer, vehicleId, ctx.effectiveUserId]
      );
    }

    return NextResponse.json({ message: `Riwayat servis '${serviceName}' berhasil diperbarui.` });
  } catch (err) {
    console.error('PUT /api/vehicles/services/[id] error:', err);
    return NextResponse.json({ message: 'Gagal memperbarui riwayat servis.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const id = Number(params.id);
    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [res] = await pool.execute(
      'DELETE FROM vehicle_service_logs WHERE id = ? AND user_id = ?',
      [id, ctx.effectiveUserId]
    );
    if (res.affectedRows === 0) {
      return NextResponse.json({ message: 'Riwayat servis tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Riwayat servis berhasil dihapus.' });
  } catch (err) {
    console.error('DELETE /api/vehicles/services/[id] error:', err);
    return NextResponse.json({ message: 'Gagal menghapus riwayat servis.' }, { status: 500 });
  }
}
