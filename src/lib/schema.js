const globalForSchema = globalThis;

export const DEFAULT_APP_SETTINGS = {
  app_name: 'emoneyku',
  app_tagline: 'Ledger & Arus Kas',
  login_title: 'Masuk ke Akun',
  login_subtitle: 'Kelola rekening, kategori, saldo, dan catatan keluar masuk Anda.',
  login_footer_text: 'TiDB Cloud Row-Level Locking • Next.js Vercel Ready',
  allow_registration: 'true',
  show_demo_login: 'true',
};

const DEFAULT_ROLES = [
  ['superadmin', 'Super Administrator', 'Otoritas tertinggi di atas Administrator, dapat memantau dan memilih data seluruh user', 1],
  ['admin', 'Administrator', 'Akses penuh manajemen user, role, pengaturan aplikasi, dan data pribadi', 1],
  ['staff', 'Staf Keuangan', 'Mencatat arus kas, rekening, dan kategori transaksi pribadi', 1],
  ['user', 'Pengguna Standar', 'Mengelola keuangan dan catatan keluar masuk pribadi', 1],
];

export async function ensureExtendedSchema(pool) {
  if (globalForSchema.__emoneykuSchemaPromise) {
    return globalForSchema.__emoneykuSchemaPromise;
  }

  globalForSchema.__emoneykuSchemaPromise = (async () => {
    await pool.execute(`
      CREATE TABLE IF NOT EXISTS roles (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        slug VARCHAR(50) NOT NULL,
        name VARCHAR(100) NOT NULL,
        description VARCHAR(255) NULL,
        is_system TINYINT(1) NOT NULL DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_roles_slug (slug)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS app_settings (
        setting_key VARCHAR(80) NOT NULL PRIMARY KEY,
        setting_value TEXT NULL,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS vehicles (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL,
        category VARCHAR(20) NOT NULL DEFAULT 'motorcycle',
        name VARCHAR(120) NOT NULL,
        brand VARCHAR(80) NULL,
        plate_number VARCHAR(30) NULL,
        year SMALLINT UNSIGNED NULL,
        current_odometer INT UNSIGNED NULL,
        notes TEXT NULL,
        image_data MEDIUMTEXT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_vehicles_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS vehicle_service_logs (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL,
        vehicle_id BIGINT UNSIGNED NOT NULL,
        service_name VARCHAR(150) NOT NULL,
        service_date DATE NOT NULL,
        odometer INT UNSIGNED NULL,
        workshop VARCHAR(120) NULL,
        cost DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        notes TEXT NULL,
        receipt_image MEDIUMTEXT NULL,
        transaction_id BIGINT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_vsl_user_vehicle (user_id, vehicle_id),
        INDEX idx_vsl_date (service_date)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS vehicle_service_plans (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL,
        vehicle_id BIGINT UNSIGNED NOT NULL,
        service_name VARCHAR(150) NOT NULL,
        planned_date DATE NULL,
        target_odometer INT UNSIGNED NULL,
        estimated_budget DECIMAL(15,2) NOT NULL DEFAULT 0.00,
        priority VARCHAR(20) NOT NULL DEFAULT 'normal',
        status VARCHAR(20) NOT NULL DEFAULT 'planned',
        notes TEXT NULL,
        last_notified_date DATE NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_vsp_user_vehicle (user_id, vehicle_id),
        INDEX idx_vsp_status (status)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.execute(`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        user_id BIGINT UNSIGNED NOT NULL,
        endpoint TEXT NOT NULL,
        endpoint_hash CHAR(64) NOT NULL,
        p256dh VARCHAR(255) NOT NULL,
        auth VARCHAR(255) NOT NULL,
        user_agent VARCHAR(255) NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        UNIQUE KEY uq_push_user_endpoint (user_id, endpoint_hash),
        INDEX idx_push_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    const [cols] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
    );
    const existingCols = new Set(cols.map((c) => String(c.COLUMN_NAME).toLowerCase()));

    if (!existingCols.has('phone')) {
      await pool.execute('ALTER TABLE users ADD COLUMN phone VARCHAR(40) NULL AFTER email');
    }
    if (!existingCols.has('address')) {
      await pool.execute('ALTER TABLE users ADD COLUMN address TEXT NULL AFTER phone');
    }
    if (!existingCols.has('role')) {
      await pool.execute("ALTER TABLE users ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'user' AFTER address");
    }
    if (!existingCols.has('avatar_image')) {
      await pool.execute('ALTER TABLE users ADD COLUMN avatar_image MEDIUMTEXT NULL AFTER role');
    }

    const [txCols] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'transactions'`
    );
    const existingTxCols = new Set(txCols.map((c) => String(c.COLUMN_NAME).toLowerCase()));
    if (!existingTxCols.has('receipt_image')) {
      await pool.execute('ALTER TABLE transactions ADD COLUMN receipt_image MEDIUMTEXT NULL AFTER notes');
    }

    const [vehCols] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicles'`
    );
    const existingVehCols = new Set(vehCols.map((c) => String(c.COLUMN_NAME).toLowerCase()));
    if (!existingVehCols.has('image_data')) {
      await pool.execute('ALTER TABLE vehicles ADD COLUMN image_data MEDIUMTEXT NULL AFTER notes');
    }

    const [vslCols] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicle_service_logs'`
    );
    const existingVslCols = new Set(vslCols.map((c) => String(c.COLUMN_NAME).toLowerCase()));
    if (!existingVslCols.has('receipt_image')) {
      await pool.execute('ALTER TABLE vehicle_service_logs ADD COLUMN receipt_image MEDIUMTEXT NULL AFTER notes');
    }
    if (!existingVslCols.has('transaction_id')) {
      await pool.execute('ALTER TABLE vehicle_service_logs ADD COLUMN transaction_id BIGINT UNSIGNED NULL AFTER receipt_image');
    }

    const [accCols] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'accounts'`
    );
    const existingAccCols = new Set(accCols.map((c) => String(c.COLUMN_NAME).toLowerCase()));
    if (!existingAccCols.has('account_holder')) {
      await pool.execute('ALTER TABLE accounts ADD COLUMN account_holder VARCHAR(120) NULL AFTER account_number');
    }

    const [vspCols] = await pool.execute(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vehicle_service_plans'`
    );
    const existingVspCols = new Set(vspCols.map((c) => String(c.COLUMN_NAME).toLowerCase()));
    if (!existingVspCols.has('last_notified_date')) {
      await pool.execute('ALTER TABLE vehicle_service_plans ADD COLUMN last_notified_date DATE NULL AFTER notes');
    }

    for (const [slug, name, description, isSystem] of DEFAULT_ROLES) {
      await pool.execute(
        `INSERT IGNORE INTO roles (slug, name, description, is_system, created_at, updated_at)
         VALUES (?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
        [slug, name, description, isSystem]
      );
    }

    for (const [key, val] of Object.entries(DEFAULT_APP_SETTINGS)) {
      await pool.execute(
        `INSERT IGNORE INTO app_settings (setting_key, setting_value, updated_at)
         VALUES (?, ?, UTC_TIMESTAMP())`,
        [key, val]
      );
    }

    // Pastikan akun demo bawaan memiliki role admin agar menu Pengaturan & Manajemen User langsung dapat diuji
    await pool.execute(
      "UPDATE users SET role = 'admin' WHERE email = 'demo@emoneyku.id' AND (role IS NULL OR role = '' OR role = 'user')"
    );
  })().catch((err) => {
    globalForSchema.__emoneykuSchemaPromise = null;
    throw err;
  });

  return globalForSchema.__emoneykuSchemaPromise;
}
