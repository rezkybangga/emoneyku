import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPool } from '@/lib/db';
import { getCashflowAnalytics } from '@/lib/analytics';
import { getAppSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const pool = getPool();
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const lastDay = new Date(yyyy, now.getMonth() + 1, 0).getDate();
  const startDate = `${yyyy}-${mm}-01`;
  const endDate = `${yyyy}-${mm}-${String(lastDay).padStart(2, '0')}`;

  const [accounts] = await pool.execute(
    'SELECT id, name, type, institution, account_number, currency, balance, is_active, color FROM accounts WHERE user_id = ? ORDER BY is_active DESC, id ASC',
    [user.id]
  );

  const [categories] = await pool.execute(
    'SELECT id, name, type, icon, color FROM categories WHERE user_id = ? ORDER BY type ASC, name ASC',
    [user.id]
  );

  const [recentTransactions] = await pool.execute(
    `SELECT t.id, t.type, t.amount, t.description, t.notes,
            CASE WHEN t.receipt_image IS NOT NULL AND t.receipt_image <> '' THEN 1 ELSE 0 END AS has_receipt,
            DATE_FORMAT(t.transaction_date, '%Y-%m-%d') AS transaction_date,
            t.status,
            a.name AS account_name,
            ta.name AS to_account_name,
            c.name AS category_name
     FROM transactions t
     LEFT JOIN accounts a ON t.account_id = a.id
     LEFT JOIN accounts ta ON t.to_account_id = ta.id
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ?
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT 8`,
    [user.id]
  );

  const totalBalance = accounts
    .filter((a) => Boolean(a.is_active))
    .reduce((sum, a) => sum + Number(a.balance || 0), 0);

  const analytics = await getCashflowAnalytics(user.id, startDate, endDate);
  const settings = await getAppSettings();

  return NextResponse.json({
    user,
    settings,
    totalBalance,
    accounts: accounts.map((a) => ({ ...a, id: Number(a.id), balance: Number(a.balance), is_active: Boolean(a.is_active) })),
    categories: categories.map((c) => ({ ...c, id: Number(c.id) })),
    recentTransactions: recentTransactions.map((t) => ({
      ...t,
      id: Number(t.id),
      amount: Number(t.amount),
      has_receipt: Boolean(t.has_receipt),
    })),
    cashflowSummary: analytics.summary,
    dailySeries: analytics.dailySeries,
    categoryBreakdown: analytics.categoryBreakdown,
    currentMonthLabel: new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(now),
  });
}
