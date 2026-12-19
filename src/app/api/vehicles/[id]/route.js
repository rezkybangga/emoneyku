import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

const VALID_CATEGORIES = ['car', 'motorcycle'];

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
    throw new Error('Format gambar harus JPG, PNG, atau WEBP.');
  }
  if (str.length > 3_500_000) {
    throw new Error('Ukuran gambar terlalu besar setelah kompresi.');
  }
  return str;
}

export async function PUT(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const id = Number(params.id);
    const body = await request.json();
    const category = String(body.category || 'motorcycle');
    const name = String(body.name || '').trim();
    const brand = body.brand ? String(body.brand).trim() : null;
    const plateNumber = body.plate_number ? String(body.plate_number).trim().toUpperCase() : null;
    const year = parseOptionalInt(body.year);
    const currentOdometer = parseOptionalInt(body.current_odometer);
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!VALID_CATEGORIES.includes(category) || !name) {
      return NextResponse.json({ message: 'Data kendaraan tidak valid.' }, { status: 400 });
    }
    if (year !== null && (year < 1950 || year > 2100)) {
      return NextResponse.json({ message: 'Tahun kendaraan tidak valid.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);

    const hasImageField = Object.prototype.hasOwnProperty.call(body, 'image_data');
    let imageData = null;
    if (hasImageField) {
      try {
        imageData = sanitizeImageData(body.image_data);
      } catch (imgErr) {
        return NextResponse.json({ message: imgErr.message }, { status: 400 });
      }
    }

    const [res] = hasImageField
      ? await pool.execute(
          `UPDATE vehicles
           SET category = ?, name = ?, brand = ?, plate_number = ?, year = ?, current_odometer = ?, notes = ?, image_data = ?, updated_at = UTC_TIMESTAMP()
           WHERE id = ? AND user_id = ?`,
          [category, name, brand, plateNumber, year, currentOdometer, notes, imageData, id, ctx.effectiveUserId]
        )
      : await pool.execute(
          `UPDATE vehicles
           SET category = ?, name = ?, brand = ?, plate_number = ?, year = ?, current_odometer = ?, notes = ?, updated_at = UTC_TIMESTAMP()
           WHERE id = ? AND user_id = ?`,
          [category, name, brand, plateNumber, year, currentOdometer, notes, id, ctx.effectiveUserId]
        );

    if (res.affectedRows === 0) {
      return NextResponse.json({ message: 'Kendaraan tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ message: `Data kendaraan '${name}' berhasil diperbarui.` });
  } catch (err) {
    console.error('PUT /api/vehicles/[id] error:', err);
    return NextResponse.json({ message: 'Gagal memperbarui data kendaraan.' }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const pool = getPool();
  await ensureExtendedSchema(pool);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      'SELECT id, name FROM vehicles WHERE id = ? AND user_id = ? LIMIT 1',
      [id, ctx.effectiveUserId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return NextResponse.json({ message: 'Kendaraan tidak ditemukan.' }, { status: 404 });
    }

    await conn.execute('DELETE FROM vehicle_service_logs WHERE vehicle_id = ? AND user_id = ?', [
      id,
      ctx.effectiveUserId,
    ]);
    await conn.execute('DELETE FROM vehicle_service_plans WHERE vehicle_id = ? AND user_id = ?', [
      id,
      ctx.effectiveUserId,
    ]);
    await conn.execute('DELETE FROM vehicles WHERE id = ? AND user_id = ?', [
      id,
      ctx.effectiveUserId,
    ]);

    await conn.commit();
    return NextResponse.json({
      message: `Kendaraan '${rows[0].name}' beserta seluruh riwayat dan rencana servisnya berhasil dihapus.`,
    });
  } catch (err) {
    await conn.rollback();
    console.error('DELETE /api/vehicles/[id] error:', err);
    return NextResponse.json({ message: 'Gagal menghapus kendaraan.' }, { status: 500 });
  } finally {
    conn.release();
  }
}
