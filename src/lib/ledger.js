import { getPool } from '@/lib/db';

export class LedgerError extends Error {
  constructor(message, code = 'LEDGER_ERROR', status = 422) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function lockAccount(conn, accountId, userId) {
  const [rows] = await conn.execute(
    'SELECT id, name, balance, is_active FROM accounts WHERE id = ? AND user_id = ? FOR UPDATE',
    [accountId, userId]
  );

  if (rows.length === 0) {
    throw new LedgerError(`Rekening #${accountId} tidak ditemukan.`, 'NOT_FOUND', 404);
  }

  const acc = rows[0];
  if (!acc.is_active) {
    throw new LedgerError(
      `Rekening '${acc.name}' sedang nonaktif dan tidak dapat bertransaksi.`,
      'INACTIVE_ACCOUNT',
      422
    );
  }

  return {
    id: Number(acc.id),
    name: acc.name,
    balance: Number(acc.balance),
  };
}

/**
 * Mengunci dua rekening secara terurut (ascending by id) untuk mencegah deadlock saat transfer bersamaan.
 */
async function lockTwoAccountsOrdered(conn, firstId, secondId, userId) {
  const [minId, maxId] = firstId < secondId ? [firstId, secondId] : [secondId, firstId];
  const [rows] = await conn.execute(
    'SELECT id, name, balance, is_active FROM accounts WHERE id IN (?, ?) AND user_id = ? ORDER BY id ASC FOR UPDATE',
    [minId, maxId, userId]
  );

  if (rows.length !== 2) {
    throw new LedgerError('Rekening sumber atau tujuan tidak ditemukan.', 'NOT_FOUND', 404);
  }

  for (const row of rows) {
    if (!row.is_active) {
      throw new LedgerError(
        `Rekening '${row.name}' sedang nonaktif dan tidak dapat bertransaksi.`,
        'INACTIVE_ACCOUNT',
        422
      );
    }
  }

  const first = rows.find((r) => Number(r.id) === Number(firstId));
  const second = rows.find((r) => Number(r.id) === Number(secondId));

  return [
    { id: Number(first.id), name: first.name, balance: Number(first.balance) },
    { id: Number(second.id), name: second.name, balance: Number(second.balance) },
  ];
}

export async function recordTransactionAtomic({
  userId,
  accountId,
  toAccountId = null,
  categoryId = null,
  type,
  amount,
  description,
  notes = null,
  transactionDate,
  idempotencyKey = null,
}) {
  const parsedAmount = Number(amount);
  if (!Number.isInteger(parsedAmount) || parsedAmount <= 0) {
    throw new LedgerError('Nominal transaksi harus bilangan bulat lebih dari 0.', 'VALIDATION_ERROR', 400);
  }

  const cleanDesc = String(description || '').trim();
  if (!cleanDesc) {
    throw new LedgerError('Keterangan transaksi wajib diisi.', 'VALIDATION_ERROR', 400);
  }

  if (!['income', 'expense', 'transfer'].includes(type)) {
    throw new LedgerError('Tipe transaksi tidak valid.', 'VALIDATION_ERROR', 400);
  }

  const cleanIdem = idempotencyKey ? String(idempotencyKey).trim() || null : null;
  const pool = getPool();

  if (cleanIdem) {
    const [existing] = await pool.execute(
      'SELECT * FROM transactions WHERE user_id = ? AND idempotency_key = ? LIMIT 1',
      [userId, cleanIdem]
    );
    if (existing.length > 0) {
      return { transaction: existing[0], idempotentReplay: true };
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (type !== 'transfer') {
      if (!categoryId) {
        throw new LedgerError('Kategori wajib dipilih.', 'VALIDATION_ERROR', 400);
      }
      const [catRows] = await conn.execute(
        'SELECT id, type FROM categories WHERE id = ? AND user_id = ? LIMIT 1',
        [categoryId, userId]
      );
      if (catRows.length === 0) {
        throw new LedgerError('Kategori tidak ditemukan.', 'NOT_FOUND', 404);
      }
      if (catRows[0].type !== type) {
        throw new LedgerError('Tipe kategori tidak sesuai dengan tipe transaksi.', 'VALIDATION_ERROR', 400);
      }
    }

    let entries = [];
    let resolvedToAccountId = null;

    if (type === 'income') {
      const acc = await lockAccount(conn, accountId, userId);
      const newBalance = acc.balance + parsedAmount;
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
        newBalance,
        acc.id,
      ]);
      entries = [[acc.id, 'credit', acc.balance, newBalance]];
    } else if (type === 'expense') {
      const acc = await lockAccount(conn, accountId, userId);
      if (acc.balance < parsedAmount) {
        throw new LedgerError(
          `Saldo rekening '${acc.name}' tidak mencukupi (tersedia Rp ${acc.balance.toLocaleString('id-ID')}).`,
          'INSUFFICIENT_BALANCE',
          422
        );
      }
      const newBalance = acc.balance - parsedAmount;
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
        newBalance,
        acc.id,
      ]);
      entries = [[acc.id, 'debit', acc.balance, newBalance]];
    } else {
      if (!toAccountId || Number(toAccountId) === Number(accountId)) {
        throw new LedgerError('Rekening tujuan wajib dipilih dan berbeda dari sumber.', 'VALIDATION_ERROR', 400);
      }
      const [source, target] = await lockTwoAccountsOrdered(conn, accountId, toAccountId, userId);
      if (source.balance < parsedAmount) {
        throw new LedgerError(
          `Saldo rekening '${source.name}' tidak mencukupi untuk transfer.`,
          'INSUFFICIENT_BALANCE',
          422
        );
      }
      const sourceNew = source.balance - parsedAmount;
      const targetNew = target.balance + parsedAmount;

      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
        sourceNew,
        source.id,
      ]);
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
        targetNew,
        target.id,
      ]);

      resolvedToAccountId = target.id;
      entries = [
        [source.id, 'debit', source.balance, sourceNew],
        [target.id, 'credit', target.balance, targetNew],
      ];
    }

    const [txRes] = await conn.execute(
      `INSERT INTO transactions
        (user_id, account_id, to_account_id, category_id, type, amount, description, notes, transaction_date, status, idempotency_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'posted', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        userId,
        accountId,
        resolvedToAccountId,
        type === 'transfer' ? null : categoryId,
        type,
        parsedAmount,
        cleanDesc,
        notes || null,
        transactionDate,
        cleanIdem,
      ]
    );

    const txId = Number(txRes.insertId);

    for (const [accId, dir, before, after] of entries) {
      await conn.execute(
        `INSERT INTO ledger_entries
          (user_id, transaction_id, account_id, direction, amount, balance_before, balance_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [userId, txId, accId, dir, parsedAmount, before, after]
      );
    }

    await conn.commit();
    const [created] = await pool.execute('SELECT * FROM transactions WHERE id = ?', [txId]);
    return { transaction: created[0], idempotentReplay: false };
  } catch (err) {
    await conn.rollback();
    if (err?.code === 'ER_DUP_ENTRY' && cleanIdem) {
      const [existing] = await pool.execute(
        'SELECT * FROM transactions WHERE user_id = ? AND idempotency_key = ? LIMIT 1',
        [userId, cleanIdem]
      );
      if (existing.length > 0) {
        return { transaction: existing[0], idempotentReplay: true };
      }
    }
    throw err;
  } finally {
    conn.release();
  }
}

export async function createAccountWithOpeningBalance({
  userId,
  name,
  type,
  institution = null,
  accountNumber = null,
  initialBalance = 0,
  color = 'emerald',
}) {
  const parsedBalance = Number(initialBalance || 0);
  if (!Number.isInteger(parsedBalance) || parsedBalance < 0) {
    throw new LedgerError('Saldo awal tidak boleh negatif.', 'VALIDATION_ERROR', 400);
  }

  const pool = getPool();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [accRes] = await conn.execute(
      `INSERT INTO accounts (user_id, name, type, institution, account_number, currency, balance, is_active, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'IDR', ?, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [userId, name.trim(), type, institution || null, accountNumber || null, parsedBalance, color || 'emerald']
    );
    const accountId = Number(accRes.insertId);

    if (parsedBalance > 0) {
      const today = new Date().toISOString().slice(0, 10);
      const [txRes] = await conn.execute(
        `INSERT INTO transactions
          (user_id, account_id, type, amount, description, transaction_date, status, created_at, updated_at)
         VALUES (?, ?, 'opening_balance', ?, ?, ?, 'posted', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [userId, accountId, parsedBalance, `Saldo awal rekening ${name.trim()}`, today]
      );
      await conn.execute(
        `INSERT INTO ledger_entries
          (user_id, transaction_id, account_id, direction, amount, balance_before, balance_after, created_at)
         VALUES (?, ?, ?, 'credit', ?, 0, ?, UTC_TIMESTAMP())`,
        [userId, Number(txRes.insertId), accountId, parsedBalance, parsedBalance]
      );
    }

    await conn.commit();
    const [rows] = await pool.execute('SELECT * FROM accounts WHERE id = ?', [accountId]);
    return rows[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function reverseTransactionAtomic(transactionId, userId, reason = null) {
  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [rows] = await conn.execute(
      'SELECT * FROM transactions WHERE id = ? AND user_id = ? FOR UPDATE',
      [transactionId, userId]
    );
    if (rows.length === 0) {
      throw new LedgerError('Transaksi tidak ditemukan.', 'NOT_FOUND', 404);
    }

    const orig = rows[0];
    if (orig.status !== 'posted') {
      throw new LedgerError('Transaksi ini sudah pernah dibatalkan.', 'CONFLICT', 409);
    }
    if (orig.type === 'reversal') {
      throw new LedgerError('Transaksi reversal tidak dapat dibatalkan ulang.', 'VALIDATION_ERROR', 400);
    }

    const amount = Number(orig.amount);
    const accId = Number(orig.account_id);
    const toAccId = orig.to_account_id ? Number(orig.to_account_id) : null;
    let entries = [];

    if (orig.type === 'income' || orig.type === 'opening_balance') {
      const acc = await lockAccount(conn, accId, userId);
      if (acc.balance < amount) {
        throw new LedgerError('Saldo rekening tidak mencukupi untuk membatalkan pemasukan ini.', 'INSUFFICIENT_BALANCE', 422);
      }
      const nextBal = acc.balance - amount;
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [nextBal, acc.id]);
      entries = [[acc.id, 'debit', acc.balance, nextBal]];
    } else if (orig.type === 'expense') {
      const acc = await lockAccount(conn, accId, userId);
      const nextBal = acc.balance + amount;
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [nextBal, acc.id]);
      entries = [[acc.id, 'credit', acc.balance, nextBal]];
    } else if (orig.type === 'transfer') {
      const [source, target] = await lockTwoAccountsOrdered(conn, accId, toAccId, userId);
      if (target.balance < amount) {
        throw new LedgerError('Saldo rekening tujuan tidak mencukupi untuk membatalkan transfer ini.', 'INSUFFICIENT_BALANCE', 422);
      }
      const sourceNext = source.balance + amount;
      const targetNext = target.balance - amount;
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [sourceNext, source.id]);
      await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [targetNext, target.id]);
      entries = [
        [source.id, 'credit', source.balance, sourceNext],
        [target.id, 'debit', target.balance, targetNext],
      ];
    }

    const revDesc = `Pembatalan: ${orig.description}${reason ? ` (${reason})` : ''}`;
    const [revRes] = await conn.execute(
      `INSERT INTO transactions
        (user_id, account_id, to_account_id, category_id, type, amount, description, notes, transaction_date, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'reversal', ?, ?, ?, ?, 'posted', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [userId, accId, toAccId, orig.category_id, amount, revDesc, reason || null, orig.transaction_date]
    );
    const revId = Number(revRes.insertId);

    await conn.execute(
      `UPDATE transactions SET status = 'reversed', reversed_by_transaction_id = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?`,
      [revId, orig.id]
    );

    for (const [eAccId, dir, before, after] of entries) {
      await conn.execute(
        `INSERT INTO ledger_entries
          (user_id, transaction_id, account_id, direction, amount, balance_before, balance_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [userId, revId, eAccId, dir, amount, before, after]
      );
    }

    await conn.commit();
    return { reversalId: revId };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
