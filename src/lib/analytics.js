import { getPool } from '@/lib/db';

export async function getCashflowAnalytics(userId, startDate, endDate, accountId = null) {
  const pool = getPool();

  const accFilter = accountId ? ' AND account_id = ?' : '';
  const baseParams = accountId ? [userId, startDate, endDate, accountId] : [userId, startDate, endDate];

  const [totalRows] = await pool.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS total_income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expense,
       COUNT(*) AS transaction_count
     FROM transactions
     WHERE user_id = ?
       AND status = 'posted'
       AND type IN ('income', 'expense')
       AND transaction_date BETWEEN ? AND ?${accFilter}`,
    baseParams
  );

  const totalIncome = Number(totalRows[0]?.total_income || 0);
  const totalExpense = Number(totalRows[0]?.total_expense || 0);
  const netCashflow = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Number(((netCashflow / totalIncome) * 100).toFixed(1)) : 0;

  const [dailyRows] = await pool.execute(
    `SELECT
       DATE_FORMAT(transaction_date, '%Y-%m-%d') AS date,
       COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
       COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
     FROM transactions
     WHERE user_id = ?
       AND status = 'posted'
       AND type IN ('income', 'expense')
       AND transaction_date BETWEEN ? AND ?${accFilter}
     GROUP BY transaction_date
     ORDER BY transaction_date ASC`,
    baseParams
  );

  const dailySeries = dailyRows.map((row) => ({
    date: row.date,
    income: Number(row.income || 0),
    expense: Number(row.expense || 0),
    net: Number(row.income || 0) - Number(row.expense || 0),
  }));

  const txAccFilter = accountId ? ' AND t.account_id = ?' : '';
  const [catRows] = await pool.execute(
    `SELECT
       COALESCE(c.id, 0) AS category_id,
       COALESCE(c.name, 'Tanpa Kategori') AS category_name,
       COALESCE(c.color, 'slate') AS color,
       t.type AS type,
       COALESCE(SUM(t.amount), 0) AS total_amount,
       COUNT(t.id) AS total_count
     FROM transactions t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ?
       AND t.status = 'posted'
       AND t.type IN ('income', 'expense')
       AND t.transaction_date BETWEEN ? AND ?${txAccFilter}
     GROUP BY c.id, c.name, c.color, t.type
     ORDER BY total_amount DESC`,
    baseParams
  );

  const categoryBreakdown = catRows.map((row) => ({
    category_id: Number(row.category_id || 0),
    category_name: row.category_name,
    color: row.color,
    type: row.type,
    total_amount: Number(row.total_amount || 0),
    total_count: Number(row.total_count || 0),
  }));

  const transferSql = accountId
    ? `SELECT COALESCE(SUM(amount), 0) AS transfer_volume
       FROM transactions
       WHERE user_id = ? AND status = 'posted' AND type = 'transfer'
         AND transaction_date BETWEEN ? AND ?
         AND (account_id = ? OR to_account_id = ?)`
    : `SELECT COALESCE(SUM(amount), 0) AS transfer_volume
       FROM transactions
       WHERE user_id = ? AND status = 'posted' AND type = 'transfer'
         AND transaction_date BETWEEN ? AND ?`;
  const transferParams = accountId
    ? [userId, startDate, endDate, accountId, accountId]
    : [userId, startDate, endDate];

  const [transferRows] = await pool.execute(transferSql, transferParams);

  return {
    summary: {
      total_income: totalIncome,
      total_expense: totalExpense,
      net_cashflow: netCashflow,
      savings_rate: savingsRate,
      transfer_volume: Number(transferRows[0]?.transfer_volume || 0),
      transaction_count: Number(totalRows[0]?.transaction_count || 0),
    },
    dailySeries,
    categoryBreakdown,
  };
}
