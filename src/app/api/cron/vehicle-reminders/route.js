import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';
import { sendWebPushToUser } from '@/lib/webpush';
import { formatDateID, formatIDR } from '@/lib/utils';

export const dynamic = 'force-dynamic';

function isLocalCronRequest(request) {
  const host = String(request.headers.get('host') || '');
  const xff = String(request.headers.get('x-forwarded-for') || '');
  // Cron lokal dari server NUVRA (curl http://127.0.0.1:3001/api/cron/vehicle-reminders)
  return (host.startsWith('127.0.0.1:') || host.startsWith('localhost:')) && !xff;
}

function getDiffDaysFromToday(dateStr) {
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / 86400000);
}

async function runReminders(request) {
  const url = new URL(request.url);
  const force = url.searchParams.get('force') === '1';
  const providedSecret = url.searchParams.get('secret') || request.headers.get('x-cron-secret') || '';
  const envSecret = process.env.CRON_SECRET || '';

  const sessionUser = await getSessionUser();
  const isCronAuthorized =
    isLocalCronRequest(request) || (Boolean(envSecret) && providedSecret === envSecret);

  if (!isCronAuthorized && !sessionUser) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const pool = getPool();
    await ensureExtendedSchema(pool);

    // Jika dipanggil manual oleh user yang login (bukan cron sistem), hanya cek plan milik user tersebut
    const scopeToUserId = !isCronAuthorized && sessionUser ? sessionUser.id : null;

    const whereClauses = [
      "p.status = 'planned'",
      'p.planned_date IS NOT NULL',
      'p.planned_date <= DATE_ADD(CURDATE(), INTERVAL 3 DAY)',
    ];
    const params = [];

    if (!force) {
      whereClauses.push('(p.last_notified_date IS NULL OR p.last_notified_date < CURDATE())');
    }
    if (scopeToUserId) {
      whereClauses.push('p.user_id = ?');
      params.push(scopeToUserId);
    }

    const [plans] = await pool.execute(
      `SELECT p.id, p.user_id, p.service_name, p.planned_date, p.estimated_budget,
              v.name AS vehicle_name, v.plate_number AS vehicle_plate
       FROM vehicle_service_plans p
       INNER JOIN vehicles v ON v.id = p.vehicle_id AND v.user_id = p.user_id
       WHERE ${whereClauses.join(' AND ')}
       ORDER BY p.planned_date ASC`,
      params
    );

    let notifiedPlans = 0;
    let totalSent = 0;

    for (const plan of plans) {
      const diff = getDiffDaysFromToday(plan.planned_date);
      let title = 'Pengingat Plan Servis Kendaraan';
      if (diff < 0) {
        title = `Servis Terlewat ${Math.abs(diff)} Hari!`;
      } else if (diff === 0) {
        title = 'Waktunya Servis Hari Ini!';
      } else {
        title = `Pengingat Servis (H-${diff})`;
      }

      const platePart = plan.vehicle_plate ? ` (${plan.vehicle_plate})` : '';
      const body = `${plan.service_name} — ${plan.vehicle_name}${platePart} • Target ${formatDateID(plan.planned_date)} • Est. ${formatIDR(plan.estimated_budget)}`;

      const res = await sendWebPushToUser(pool, Number(plan.user_id), {
        title,
        body,
        url: '/vehicles',
        tag: `vehicle-plan-${plan.id}`,
      });

      if (res.sent > 0) {
        notifiedPlans += 1;
        totalSent += res.sent;
        await pool.execute(
          'UPDATE vehicle_service_plans SET last_notified_date = CURDATE() WHERE id = ?',
          [plan.id]
        );
      }
    }

    return NextResponse.json({
      checkedPlans: plans.length,
      notifiedPlans,
      totalSent,
      message:
        plans.length === 0
          ? 'Belum ada plan servis dalam 3 hari ke depan yang perlu diingatkan.'
          : totalSent > 0
            ? `${notifiedPlans} pengingat plan servis berhasil dikirim ke HP (${totalSent} notifikasi).`
            : `Ditemukan ${plans.length} plan servis mendekati jadwal, namun belum ada perangkat HP yang mengaktifkan notifikasi.`,
    });
  } catch (err) {
    console.error('Vehicle reminders cron error:', err);
    return NextResponse.json({ message: 'Gagal menjalankan pengingat servis.' }, { status: 500 });
  }
}

export async function GET(request) {
  return runReminders(request);
}

export async function POST(request) {
  return runReminders(request);
}
