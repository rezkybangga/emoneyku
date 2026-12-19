import { getPool } from '@/lib/db';

export class LedgerError extends Error {
  constructor(message, code = 'LEDGER_ERROR', status = 422) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

function sanitizeReceiptImage(receiptImage) {
  if (receiptImage === null || receiptImage === undefined || receiptImage === '') {
    return null;
  }
  const str = String(receiptImage).trim();
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(str)) {
    throw new LedgerError(
      'Format foto struk tidak valid. Gunakan gambar JPG, PNG, atau WEBP.',
      'VALIDATION_ERROR',
      400
    );
  }
  if (str.length > 2_600_000) {
    throw new LedgerError(
      'Ukuran foto struk terlalu besar setelah kompresi (maks. 2 MB).',
      'VALIDATION_ERROR',
      400
    );
  }
  return str;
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
  receiptImage = null,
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

  const cleanReceipt = sanitizeReceiptImage(receiptImage);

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
        (user_id, account_id, to_account_id, category_id, type, amount, description, notes, receipt_image, transaction_date, status, idempotency_key, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'posted', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        userId,
        accountId,
        resolvedToAccountId,
        type === 'transfer' ? null : categoryId,
        type,
        parsedAmount,
        cleanDesc,
        notes || null,
        cleanReceipt,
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
  accountHolder = null,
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
      `INSERT INTO accounts (user_id, name, type, institution, account_number, account_holder, currency, balance, is_active, color, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'IDR', ?, 1, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [
        userId,
        name.trim(),
        type,
        institution || null,
        accountNumber || null,
        accountHolder || null,
        parsedBalance,
        color || 'emerald',
      ]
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

export async function updateTransactionAtomic({
  transactionId,
  userId,
  accountId,
  toAccountId = null,
  categoryId = null,
  type,
  amount,
  description,
  notes = null,
  receiptImage = undefined,
  transactionDate,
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
    throw new LedgerError('Tipe transaksi tidak valid untuk diedit.', 'VALIDATION_ERROR', 400);
  }

  if (type === 'transfer' && (!toAccountId || Number(toAccountId) === Number(accountId))) {
    throw new LedgerError('Rekening tujuan wajib dipilih dan berbeda dari sumber.', 'VALIDATION_ERROR', 400);
  }

  const pool = getPool();
  const conn = await pool.getConnection();

  try {
    await conn.beginTransaction();

    const [txRows] = await conn.execute(
      'SELECT * FROM transactions WHERE id = ? AND user_id = ? FOR UPDATE',
      [transactionId, userId]
    );
    if (txRows.length === 0) {
      throw new LedgerError('Transaksi tidak ditemukan.', 'NOT_FOUND', 404);
    }

    const orig = txRows[0];
    if (orig.status !== 'posted' || !['income', 'expense', 'transfer'].includes(orig.type)) {
      throw new LedgerError(
        'Hanya transaksi aktif bertipe pemasukan, pengeluaran, atau transfer yang dapat diedit.',
        'CONFLICT',
        409
      );
    }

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

    const oldAccId = Number(orig.account_id);
    const oldToAccId = orig.to_account_id ? Number(orig.to_account_id) : null;
    const newAccId = Number(accountId);
    const newToAccId = type === 'transfer' ? Number(toAccountId) : null;

    const distinctIds = Array.from(
      new Set([oldAccId, oldToAccId, newAccId, newToAccId].filter((id) => id && id > 0))
    ).sort((a, b) => a - b);

    const placeholders = distinctIds.map(() => '?').join(', ');
    const [accRows] = await conn.execute(
      `SELECT id, name, balance, is_active FROM accounts WHERE id IN (${placeholders}) AND user_id = ? ORDER BY id ASC FOR UPDATE`,
      [...distinctIds, userId]
    );

    if (accRows.length !== distinctIds.length) {
      throw new LedgerError('Rekening tidak ditemukan.', 'NOT_FOUND', 404);
    }

    const accMap = new Map();
    for (const row of accRows) {
      accMap.set(Number(row.id), {
        id: Number(row.id),
        name: row.name,
        balance: Number(row.balance),
        initialBalance: Number(row.balance),
        isActive: Boolean(row.is_active),
      });
    }

    if (!accMap.get(newAccId)?.isActive) {
      throw new LedgerError(`Rekening '${accMap.get(newAccId)?.name}' sedang nonaktif.`, 'INACTIVE_ACCOUNT', 422);
    }
    if (newToAccId && !accMap.get(newToAccId)?.isActive) {
      throw new LedgerError(`Rekening '${accMap.get(newToAccId)?.name}' sedang nonaktif.`, 'INACTIVE_ACCOUNT', 422);
    }

    // 1. Kembalikan efek transaksi lama
    const oldAmount = Number(orig.amount);
    if (orig.type === 'income') {
      accMap.get(oldAccId).balance -= oldAmount;
    } else if (orig.type === 'expense') {
      accMap.get(oldAccId).balance += oldAmount;
    } else if (orig.type === 'transfer') {
      accMap.get(oldAccId).balance += oldAmount;
      if (oldToAccId && accMap.has(oldToAccId)) {
        accMap.get(oldToAccId).balance -= oldAmount;
      }
    }

    // 2. Terapkan efek transaksi baru
    const newEntries = [];
    if (type === 'income') {
      const target = accMap.get(newAccId);
      const before = target.balance;
      target.balance += parsedAmount;
      newEntries.push([newAccId, 'credit', before, target.balance]);
    } else if (type === 'expense') {
      const target = accMap.get(newAccId);
      const before = target.balance;
      target.balance -= parsedAmount;
      newEntries.push([newAccId, 'debit', before, target.balance]);
    } else {
      const src = accMap.get(newAccId);
      const dst = accMap.get(newToAccId);
      const srcBefore = src.balance;
      const dstBefore = dst.balance;
      src.balance -= parsedAmount;
      dst.balance += parsedAmount;
      newEntries.push([newAccId, 'debit', srcBefore, src.balance]);
      newEntries.push([newToAccId, 'credit', dstBefore, dst.balance]);
    }

    // 3. Validasi tidak ada saldo negatif
    for (const acc of accMap.values()) {
      if (acc.balance < 0) {
        throw new LedgerError(
          `Perubahan ditolak karena saldo rekening '${acc.name}' akan menjadi minus.`,
          'INSUFFICIENT_BALANCE',
          422
        );
      }
    }

    // 4. Simpan saldo baru & transaksi
    for (const acc of accMap.values()) {
      if (acc.balance !== acc.initialBalance) {
        await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
          acc.balance,
          acc.id,
        ]);
      }
    }

    const nextReceipt =
      receiptImage === undefined ? orig.receipt_image : sanitizeReceiptImage(receiptImage);

    await conn.execute(
      `UPDATE transactions
       SET account_id = ?, to_account_id = ?, category_id = ?, type = ?, amount = ?,
           description = ?, notes = ?, receipt_image = ?, transaction_date = ?, updated_at = UTC_TIMESTAMP()
       WHERE id = ? AND user_id = ?`,
      [
        newAccId,
        newToAccId,
        type === 'transfer' ? null : categoryId,
        type,
        parsedAmount,
        cleanDesc,
        notes || null,
        nextReceipt,
        transactionDate,
        transactionId,
        userId,
      ]
    );

    await conn.execute('DELETE FROM ledger_entries WHERE transaction_id = ? AND user_id = ?', [
      transactionId,
      userId,
    ]);

    for (const [eAccId, dir, before, after] of newEntries) {
      await conn.execute(
        `INSERT INTO ledger_entries
          (user_id, transaction_id, account_id, direction, amount, balance_before, balance_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [userId, transactionId, eAccId, dir, parsedAmount, before, after]
      );
    }

    await conn.commit();
    return { id: Number(transactionId) };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function deleteTransactionAtomic(transactionId, userId) {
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

    if (orig.type === 'reversal') {
      await conn.execute(
        "UPDATE transactions SET status = 'posted', reversed_by_transaction_id = NULL WHERE reversed_by_transaction_id = ? AND user_id = ?",
        [transactionId, userId]
      );
    } else {
      await conn.execute(
        'UPDATE transactions SET reversed_by_transaction_id = NULL WHERE reversed_by_transaction_id = ? AND user_id = ?',
        [transactionId, userId]
      );
    }

    if (orig.status === 'posted' && orig.type !== 'reversal') {
      const amount = Number(orig.amount);
      const accId = Number(orig.account_id);
      const toAccId = orig.to_account_id ? Number(orig.to_account_id) : null;

      if (orig.type === 'income' || orig.type === 'opening_balance') {
        const acc = await lockAccount(conn, accId, userId);
        if (acc.balance < amount) {
          throw new LedgerError(
            `Saldo rekening '${acc.name}' tidak mencukupi untuk menghapus transaksi ini.`,
            'INSUFFICIENT_BALANCE',
            422
          );
        }
        await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
          acc.balance - amount,
          acc.id,
        ]);
      } else if (orig.type === 'expense') {
        const acc = await lockAccount(conn, accId, userId);
        await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
          acc.balance + amount,
          acc.id,
        ]);
      } else if (orig.type === 'transfer' && toAccId) {
        const [source, target] = await lockTwoAccountsOrdered(conn, accId, toAccId, userId);
        if (target.balance < amount) {
          throw new LedgerError(
            `Saldo rekening '${target.name}' tidak mencukupi untuk menghapus transfer ini.`,
            'INSUFFICIENT_BALANCE',
            422
          );
        }
        await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
          source.balance + amount,
          source.id,
        ]);
        await conn.execute('UPDATE accounts SET balance = ?, updated_at = UTC_TIMESTAMP() WHERE id = ?', [
          target.balance - amount,
          target.id,
        ]);
      }
    }

    await conn.execute('DELETE FROM ledger_entries WHERE transaction_id = ? AND user_id = ?', [
      transactionId,
      userId,
    ]);
    await conn.execute('DELETE FROM transactions WHERE id = ? AND user_id = ?', [
      transactionId,
      userId,
    ]);

    await conn.commit();
    return { deleted: true };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
