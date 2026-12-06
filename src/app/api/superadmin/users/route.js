import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { ensureExtendedSchema } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getEffectiveContext();
  if (!ctx) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

  if (ctx.sessionUser.role !== 'superadmin') {
    return NextResponse.json(
      { message: 'Menu ini khusus untuk role Superadmin.' },
      { status: 403 }
    );
  }

  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [rows] = await pool.execute(
    `SELECT u.id, u.name, u.email, u.phone, u.address, u.role,
            COALESCE(r.name, u.role) AS role_name,
            (SELECT COUNT(*) FROM accounts a WHERE a.user_id = u.id AND a.is_active = 1) AS account_count,
            (SELECT COALESCE(SUM(a.balance), 0) FROM accounts a WHERE a.user_id = u.id AND a.is_active = 1) AS total_balance,
            (SELECT COUNT(*) FROM transactions t WHERE t.user_id = u.id AND t.status = 'posted') AS transaction_count
     FROM users u
     LEFT JOIN roles r ON r.slug = u.role
     ORDER BY (u.id = ?) DESC, u.id ASC`,
    [ctx.sessionUser.id]
  );

  return NextResponse.json({
    sessionUser: ctx.sessionUser,
    effectiveUserId: ctx.effectiveUserId,
    targetUser: ctx.targetUser,
    isActingAs: ctx.isActingAs,
    users: rows.map((u) => ({
      id: Number(u.id),
      name: u.name,
      email: u.email,
      phone: u.phone || '',
      address: u.address || '',
      role: u.role || 'user',
      role_name: u.role_name || u.role || 'user',
      account_count: Number(u.account_count || 0),
      total_balance: Number(u.total_balance || 0),
      transaction_count: Number(u.transaction_count || 0),
      is_self: Number(u.id) === ctx.sessionUser.id,
      is_selected: Number(u.id) === ctx.effectiveUserId,
    })),
  });
}
