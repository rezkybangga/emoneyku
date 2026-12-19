import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

const VALID_CATEGORIES = ['car', 'motorcycle'];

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
    throw new Error('Format gambar harus JPG, PNG, atau WEBP.');
  }
  if (str.length > 3_500_000) {
    throw new Error('Ukuran gambar terlalu besar setelah kompresi.');
  }
  return str;
}

export async function GET() {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [vehicleRows] = await pool.execute(
      `SELECT id, category, name, brand, plate_number, year, current_odometer, notes, image_data, created_at, updated_at
       FROM vehicles
       WHERE user_id = ?
       ORDER BY created_at DESC, id DESC`,
      [ctx.effectiveUserId]
    );

    const [logRows] = await pool.execute(
      `SELECT l.id, l.vehicle_id, l.service_name, l.service_date, l.odometer, l.workshop, l.cost, l.notes,
              (l.receipt_image IS NOT NULL AND l.receipt_image <> '') AS has_receipt,
              l.transaction_id,
              l.created_at,
              v.name AS vehicle_name, v.category AS vehicle_category, v.plate_number AS vehicle_plate
       FROM vehicle_service_logs l
       INNER JOIN vehicles v ON v.id = l.vehicle_id AND v.user_id = l.user_id
       WHERE l.user_id = ?
       ORDER BY l.service_date DESC, l.id DESC`,
      [ctx.effectiveUserId]
    );

    const [planRows] = await pool.execute(
      `SELECT p.id, p.vehicle_id, p.service_name, p.planned_date, p.target_odometer, p.estimated_budget,
              p.priority, p.status, p.notes, p.created_at,
              v.name AS vehicle_name, v.category AS vehicle_category, v.plate_number AS vehicle_plate
       FROM vehicle_service_plans p
       INNER JOIN vehicles v ON v.id = p.vehicle_id AND v.user_id = p.user_id
       WHERE p.user_id = ?
       ORDER BY
         CASE p.status WHEN 'planned' THEN 0 WHEN 'completed' THEN 1 ELSE 2 END ASC,
         CASE WHEN p.planned_date IS NULL THEN 1 ELSE 0 END ASC,
         p.planned_date ASC,
         p.id DESC`,
      [ctx.effectiveUserId]
    );

    const vehicles = vehicleRows.map((v) => ({
      ...v,
      id: Number(v.id),
      year: v.year !== null ? Number(v.year) : null,
      current_odometer: v.current_odometer !== null ? Number(v.current_odometer) : null,
    }));

    const serviceLogs = logRows.map((l) => ({
      ...l,
      id: Number(l.id),
      vehicle_id: Number(l.vehicle_id),
      odometer: l.odometer !== null ? Number(l.odometer) : null,
      cost: Number(l.cost || 0),
      has_receipt: Boolean(l.has_receipt),
      transaction_id: l.transaction_id ? Number(l.transaction_id) : null,
    }));

    const servicePlans = planRows.map((p) => ({
      ...p,
      id: Number(p.id),
      vehicle_id: Number(p.vehicle_id),
      target_odometer: p.target_odometer !== null ? Number(p.target_odometer) : null,
      estimated_budget: Number(p.estimated_budget || 0),
    }));

    const activePlans = servicePlans.filter((p) => p.status === 'planned');
    const nextPlan = activePlans.find((p) => p.planned_date) || activePlans[0] || null;

    const summary = {
      totalVehicles: vehicles.length,
      carCount: vehicles.filter((v) => v.category === 'car').length,
      motorcycleCount: vehicles.filter((v) => v.category === 'motorcycle').length,
      totalServiceLogs: serviceLogs.length,
      totalSpent: serviceLogs.reduce((sum, l) => sum + l.cost, 0),
      activePlansCount: activePlans.length,
      totalPlannedBudget: activePlans.reduce((sum, p) => sum + p.estimated_budget, 0),
      nextPlan: nextPlan
        ? {
            id: nextPlan.id,
            service_name: nextPlan.service_name,
            vehicle_name: nextPlan.vehicle_name,
            planned_date: nextPlan.planned_date,
            estimated_budget: nextPlan.estimated_budget,
          }
        : null,
    };

    return NextResponse.json({ vehicles, serviceLogs, servicePlans, summary });
  } catch (err) {
    console.error('GET /api/vehicles error:', err);
    return NextResponse.json({ message: 'Gagal memuat data kendaraan.' }, { status: 500 });
  }
}

export async function POST(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const category = String(body.category || 'motorcycle');
    const name = String(body.name || '').trim();
    const brand = body.brand ? String(body.brand).trim() : null;
    const plateNumber = body.plate_number ? String(body.plate_number).trim().toUpperCase() : null;
    const year = parseOptionalInt(body.year);
    const currentOdometer = parseOptionalInt(body.current_odometer);
    const notes = body.notes ? String(body.notes).trim() : null;
    let imageData = null;
    try {
      imageData = sanitizeImageData(body.image_data);
    } catch (imgErr) {
      return NextResponse.json({ message: imgErr.message }, { status: 400 });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json({ message: 'Kategori kendaraan harus Mobil atau Sepeda Motor.' }, { status: 400 });
    }
    if (!name) {
      return NextResponse.json({ message: 'Nama / model kendaraan wajib diisi.' }, { status: 400 });
    }
    if (year !== null && (year < 1950 || year > 2100)) {
      return NextResponse.json({ message: 'Tahun kendaraan tidak valid.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [res] = await pool.execute(
      `INSERT INTO vehicles (user_id, category, name, brand, plate_number, year, current_odometer, notes, image_data, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [ctx.effectiveUserId, category, name, brand, plateNumber, year, currentOdometer, notes, imageData]
    );

    return NextResponse.json(
      {
        id: Number(res.insertId),
        message: `Kendaraan '${name}' berhasil ditambahkan.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/vehicles error:', err);
    return NextResponse.json({ message: 'Gagal menambahkan kendaraan.' }, { status: 500 });
  }
}
