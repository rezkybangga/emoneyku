import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { getCashflowAnalytics } from '@/lib/analytics';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const ctx = await getEffectiveContext();
  if (!ctx) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const { effectiveUserId } = ctx;
  const { searchParams } = new URL(request.url);
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();

  const startDate = searchParams.get('start_date') || `${yyyy}-${mm}-01`;
  const endDate = searchParams.get('end_date') || `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;
  const accountParam = searchParams.get('account_id') || 'all';
  const accountId = accountParam !== 'all' && /^\d+$/.test(accountParam) ? Number(accountParam) : null;

  const pool = getPool();
  const [accounts] = await pool.execute(
    'SELECT id, name, type, balance, is_active, color FROM accounts WHERE user_id = ? ORDER BY is_active DESC, name ASC',
    [effectiveUserId]
  );

  const totalBalance = accounts
    .filter((a) => Boolean(a.is_active))
    .reduce((sum, a) => sum + Number(a.balance || 0), 0);

  const report = await getCashflowAnalytics(effectiveUserId, startDate, endDate, accountId);

  return NextResponse.json({
    filters: { start_date: startDate, end_date: endDate, account_id: accountParam },
    accounts: accounts.map((a) => ({
      ...a,
      id: Number(a.id),
      balance: Number(a.balance),
      is_active: Boolean(a.is_active),
    })),
    totalBalance,
    ...report,
  });
}
