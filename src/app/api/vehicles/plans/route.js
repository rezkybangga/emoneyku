import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

const VALID_PRIORITIES = ['low', 'normal', 'high'];
const VALID_STATUSES = ['planned', 'completed', 'cancelled'];

function parseOptionalInt(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

export async function POST(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  try {
    const body = await request.json();
    const vehicleId = Number(body.vehicle_id);
    const serviceName = String(body.service_name || '').trim();
    const plannedDate = body.planned_date ? String(body.planned_date).trim() : null;
    const targetOdometer = parseOptionalInt(body.target_odometer);
    const estimatedBudget = Number(body.estimated_budget || 0);
    const priority = VALID_PRIORITIES.includes(body.priority) ? body.priority : 'normal';
    const status = VALID_STATUSES.includes(body.status) ? body.status : 'planned';
    const notes = body.notes ? String(body.notes).trim() : null;

    if (!vehicleId || !Number.isFinite(vehicleId)) {
      return NextResponse.json({ message: 'Pilih kendaraan terlebih dahulu.' }, { status: 400 });
    }
    if (!serviceName) {
      return NextResponse.json({ message: 'Nama rencana servis wajib diisi.' }, { status: 400 });
    }
    if (plannedDate && !/^\d{4}-\d{2}-\d{2}$/.test(plannedDate)) {
      return NextResponse.json({ message: 'Format target tanggal tidak valid.' }, { status: 400 });
    }
    if (!Number.isFinite(estimatedBudget) || estimatedBudget < 0) {
      return NextResponse.json({ message: 'Estimasi budget tidak valid.' }, { status: 400 });
    }

    const pool = getPool();
    await ensureExtendedSchema(pool);

    const [vRows] = await pool.execute(
      'SELECT id, name FROM vehicles WHERE id = ? AND user_id = ? LIMIT 1',
      [vehicleId, ctx.effectiveUserId]
    );
    if (vRows.length === 0) {
      return NextResponse.json({ message: 'Kendaraan tidak ditemukan.' }, { status: 404 });
    }

    const [res] = await pool.execute(
      `INSERT INTO vehicle_service_plans
        (user_id, vehicle_id, service_name, planned_date, target_odometer, estimated_budget, priority, status, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        ctx.effectiveUserId,
        vehicleId,
        serviceName,
        plannedDate,
        targetOdometer,
        estimatedBudget,
        priority,
        status,
        notes,
      ]
    );

    return NextResponse.json(
      {
        id: Number(res.insertId),
        message: `Plan servis '${serviceName}' untuk ${vRows[0].name} berhasil ditambahkan.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('POST /api/vehicles/plans error:', err);
    return NextResponse.json({ message: 'Gagal menambahkan plan servis.' }, { status: 500 });
  }
}
