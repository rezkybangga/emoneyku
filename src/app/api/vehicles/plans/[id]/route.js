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

export async function PUT(request, { params }) {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const pool = getPool();
  await ensureExtendedSchema(pool);

  try {
    const body = await request.json();

    // Aksi cepat: Tandai plan selesai dan langsung catat ke Riwayat Servis
    if (body.complete_and_log === true) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();

        const [planRows] = await conn.execute(
          'SELECT * FROM vehicle_service_plans WHERE id = ? AND user_id = ? LIMIT 1',
          [id, ctx.effectiveUserId]
        );
        if (planRows.length === 0) {
          await conn.rollback();
          return NextResponse.json({ message: 'Plan servis tidak ditemukan.' }, { status: 404 });
        }

        const plan = planRows[0];
        const actualDate =
          body.service_date && /^\d{4}-\d{2}-\d{2}$/.test(String(body.service_date))
            ? String(body.service_date)
            : new Date().toISOString().slice(0, 10);
        const actualCost =
          body.actual_cost !== undefined && body.actual_cost !== ''
            ? Number(body.actual_cost)
            : Number(plan.estimated_budget || 0);
        const actualOdometer =
          body.odometer !== undefined && body.odometer !== ''
            ? parseOptionalInt(body.odometer)
            : plan.target_odometer !== null
              ? Number(plan.target_odometer)
              : null;
        const workshop = body.workshop ? String(body.workshop).trim() : null;
        const notes = body.notes ? String(body.notes).trim() : plan.notes || null;
        let receiptImage = null;
        try {
          receiptImage = sanitizeImageData(body.receipt_image);
        } catch (imgErr) {
          await conn.rollback();
          return NextResponse.json({ message: imgErr.message }, { status: 400 });
        }

        if (!Number.isFinite(actualCost) || actualCost < 0) {
          await conn.rollback();
          return NextResponse.json({ message: 'Biaya aktual tidak valid.' }, { status: 400 });
        }

        await conn.execute(
          `UPDATE vehicle_service_plans
           SET status = 'completed', updated_at = UTC_TIMESTAMP()
           WHERE id = ? AND user_id = ?`,
          [id, ctx.effectiveUserId]
        );

        await conn.execute(
          `INSERT INTO vehicle_service_logs
            (user_id, vehicle_id, service_name, service_date, odometer, workshop, cost, notes, receipt_image, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
          [
            ctx.effectiveUserId,
            Number(plan.vehicle_id),
            plan.service_name,
            actualDate,
            actualOdometer,
            workshop,
            actualCost,
            notes,
            receiptImage,
          ]
        );

        if (actualOdometer !== null) {
          const [vRows] = await conn.execute(
            'SELECT current_odometer FROM vehicles WHERE id = ? AND user_id = ? LIMIT 1',
            [Number(plan.vehicle_id), ctx.effectiveUserId]
          );
          const prevOdo = vRows[0]?.current_odometer !== null ? Number(vRows[0]?.current_odometer || 0) : 0;
          if (actualOdometer > prevOdo) {
            await conn.execute(
              'UPDATE vehicles SET current_odometer = ?, updated_at = UTC_TIMESTAMP() WHERE id = ? AND user_id = ?',
              [actualOdometer, Number(plan.vehicle_id), ctx.effectiveUserId]
            );
          }
        }

        await conn.commit();
        return NextResponse.json({
          message: `Plan '${plan.service_name}' ditandai selesai dan otomatis masuk ke Riwayat Servis.`,
        });
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    const vehicleId = Number(body.vehicle_id);
    const serviceName = String(body.service_name || '').trim();
    const plannedDate = body.planned_date ? String(body.planned_date).trim() : null;
    const targetOdometer = parseOptionalInt(body.target_odometer);
    const estimatedBudget = Number(body.estimated_budget || 0);
    const priority = VALID_PRIORITIES.includes(body.priority) ? body.priority : 'normal';
    const status = VALID_STATUSES.includes(body.status) ? body.status : 'planned';
    const notes = body.notes ? String(body.notes).trim() : null;

    if (
      !vehicleId ||
      !serviceName ||
      (plannedDate && !/^\d{4}-\d{2}-\d{2}$/.test(plannedDate)) ||
      !Number.isFinite(estimatedBudget) ||
      estimatedBudget < 0
    ) {
      return NextResponse.json({ message: 'Data plan servis tidak valid.' }, { status: 400 });
    }

    const [vRows] = await pool.execute(
      'SELECT id FROM vehicles WHERE id = ? AND user_id = ? LIMIT 1',
      [vehicleId, ctx.effectiveUserId]
    );
    if (vRows.length === 0) {
      return NextResponse.json({ message: 'Kendaraan tidak ditemukan.' }, { status: 404 });
    }

    const [res] = await pool.execute(
      `UPDATE vehicle_service_plans
       SET vehicle_id = ?, service_name = ?, planned_date = ?, target_odometer = ?, estimated_budget = ?,
           priority = ?, status = ?, notes = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ? AND user_id = ?`,
      [
        vehicleId,
        serviceName,
        plannedDate,
        targetOdometer,
        estimatedBudget,
        priority,
        status,
        notes,
        id,
        ctx.effectiveUserId,
      ]
    );

    if (res.affectedRows === 0) {
      return NextResponse.json({ message: 'Plan servis tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ message: `Plan servis '${serviceName}' berhasil diperbarui.` });
  } catch (err) {
    console.error('PUT /api/vehicles/plans/[id] error:', err);
    return NextResponse.json({ message: 'Gagal memperbarui plan servis.' }, { status: 500 });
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
      'DELETE FROM vehicle_service_plans WHERE id = ? AND user_id = ?',
      [id, ctx.effectiveUserId]
    );
    if (res.affectedRows === 0) {
      return NextResponse.json({ message: 'Plan servis tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Plan servis berhasil dihapus.' });
  } catch (err) {
    console.error('DELETE /api/vehicles/plans/[id] error:', err);
    return NextResponse.json({ message: 'Gagal menghapus plan servis.' }, { status: 500 });
  }
}
