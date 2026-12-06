import bcrypt from 'bcryptjs';
import { ensureExtendedSchema } from '@/lib/schema';

const DEFAULT_CATEGORIES = [
  ['Gaji & Upah', 'income', 'briefcase', 'emerald', 'Pendapatan gaji bulanan atau honorarium'],
  ['Usaha & Freelance', 'income', 'laptop', 'teal', 'Pemasukan proyek lepas atau hasil bisnis'],
  ['Investasi & Dividen', 'income', 'trending-up', 'sky', 'Bunga, bagi hasil, atau keuntungan investasi'],
  ['Bonus & Hadiah', 'income', 'gift', 'amber', 'THR, komisi, atau penerimaan lain'],
  ['Makan & Minum', 'expense', 'utensils', 'rose', 'Kebutuhan makan harian, kopi, dan belanja dapur'],
  ['Transportasi', 'expense', 'car', 'indigo', 'BBM, tol, parkir, dan transportasi umum'],
  ['Tagihan & Utilitas', 'expense', 'zap', 'amber', 'Listrik, air, internet, pulsa, dan sewa'],
  ['Belanja Kebutuhan', 'expense', 'shopping-bag', 'violet', 'Kebutuhan rumah tangga dan pribadi'],
  ['Kesehatan', 'expense', 'heart-pulse', 'red', 'Obat, klinik, dan asuransi kesehatan'],
  ['Hiburan & Langganan', 'expense', 'gamepad-2', 'cyan', 'Streaming, rekreasi, dan hobi'],
];

export async function provisionDefaultCategories(conn, userId) {
  for (const [name, type, icon, color, description] of DEFAULT_CATEGORIES) {
    await conn.execute(
      `INSERT IGNORE INTO categories (user_id, name, type, icon, color, description, is_default, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [userId, name, type, icon, color, description]
    );
  }
}

export async function ensureSuperadminUser(pool) {
  await ensureExtendedSchema(pool);

  const [existing] = await pool.execute(
    'SELECT id, name, email, phone, address, role, password FROM users WHERE email = ? LIMIT 1',
    ['superadmin@emoneyku.id']
  );

  if (existing.length > 0) {
    if (existing[0].role !== 'superadmin') {
      await pool.execute("UPDATE users SET role = 'superadmin' WHERE id = ?", [existing[0].id]);
      existing[0].role = 'superadmin';
    }
    return existing[0];
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const hash = await bcrypt.hash('password123', 10);
    const [res] = await conn.execute(
      `INSERT INTO users (name, email, phone, address, role, password, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'superadmin', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      ['Super Admin', 'superadmin@emoneyku.id', '081100009999', 'Kantor Pusat emoneyku', hash]
    );
    const userId = Number(res.insertId);
    await provisionDefaultCategories(conn, userId);
    await conn.commit();

    const [created] = await pool.execute(
      'SELECT id, name, email, phone, address, role, password FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    return created[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function ensureDemoUser(pool) {
  await ensureExtendedSchema(pool);
  await ensureSuperadminUser(pool);

  const [existing] = await pool.execute(
    'SELECT id, name, email, phone, address, role, password FROM users WHERE email = ? LIMIT 1',
    ['demo@emoneyku.id']
  );

  if (existing.length > 0) {
    return existing[0];
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const hash = await bcrypt.hash('password123', 10);
    const [userRes] = await conn.execute(
      `INSERT INTO users (name, email, phone, address, role, password, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'admin', ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      ['Akmal Pratama', 'demo@emoneyku.id', '081234567890', 'Jakarta Selatan, Indonesia', hash]
    );
    const userId = Number(userRes.insertId);

    await provisionDefaultCategories(conn, userId);

    const [bcaRes] = await conn.execute(
      `INSERT INTO accounts (user_id, name, type, institution, account_number, currency, balance, is_active, color, created_at, updated_at)
       VALUES (?, 'BCA Utama', 'bank', 'Bank Central Asia', '8830-1122-90', 'IDR', 14250000, 1, 'sky', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [userId]
    );
    const [gopayRes] = await conn.execute(
      `INSERT INTO accounts (user_id, name, type, institution, account_number, currency, balance, is_active, color, created_at, updated_at)
       VALUES (?, 'GoPay Harian', 'ewallet', 'GoPay', '0812-3456-7890', 'IDR', 1850000, 1, 'emerald', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [userId]
    );
    const [cashRes] = await conn.execute(
      `INSERT INTO accounts (user_id, name, type, institution, account_number, currency, balance, is_active, color, created_at, updated_at)
       VALUES (?, 'Dompet Tunai', 'cash', 'Tunai', NULL, 'IDR', 650000, 1, 'amber', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
      [userId]
    );

    const [cats] = await conn.execute('SELECT id, name FROM categories WHERE user_id = ?', [userId]);
    const catMap = Object.fromEntries(cats.map((c) => [c.name, Number(c.id)]));

    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const startOfMonth = `${yyyy}-${mm}-01`;
    const day2 = `${yyyy}-${mm}-02`;
    const day4 = `${yyyy}-${mm}-04`;
    const day5 = `${yyyy}-${mm}-05`;
    const todayStr = `${yyyy}-${mm}-${dd}`;

    const samples = [
      [Number(bcaRes.insertId), catMap['Gaji & Upah'], 'income', 15000000, 'Gaji Bulanan', day2, 'credit', 0, 15000000],
      [Number(gopayRes.insertId), catMap['Usaha & Freelance'], 'income', 2500000, 'Pembayaran Proyek UI', day4, 'credit', 0, 2500000],
      [Number(bcaRes.insertId), catMap['Tagihan & Utilitas'], 'expense', 750000, 'Internet & Listrik Bulanan', day5, 'debit', 15000000, 14250000],
      [Number(gopayRes.insertId), catMap['Makan & Minum'], 'expense', 650000, 'Belanja Makan & Kopi Mingguan', todayStr, 'debit', 2500000, 1850000],
      [Number(cashRes.insertId), catMap['Bonus & Hadiah'], 'income', 650000, 'Saldo Awal Tunai', startOfMonth, 'credit', 0, 650000],
    ];

    for (const [accId, catId, type, amount, desc, dateStr, dir, before, after] of samples) {
      const [txRes] = await conn.execute(
        `INSERT INTO transactions (user_id, account_id, category_id, type, amount, description, transaction_date, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'posted', UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [userId, accId, catId || null, type, amount, desc, dateStr]
      );
      await conn.execute(
        `INSERT INTO ledger_entries (user_id, transaction_id, account_id, direction, amount, balance_before, balance_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())`,
        [userId, Number(txRes.insertId), accId, dir, amount, before, after]
      );
    }

    await conn.commit();
    const [created] = await pool.execute(
      'SELECT id, name, email, phone, address, role, password FROM users WHERE id = ? LIMIT 1',
      [userId]
    );
    return created[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
