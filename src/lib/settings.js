import { getPool } from '@/lib/db';
import { DEFAULT_APP_SETTINGS, ensureExtendedSchema } from '@/lib/schema';

export async function getAppSettings() {
  const pool = getPool();
  await ensureExtendedSchema(pool);

  const [rows] = await pool.execute('SELECT setting_key, setting_value FROM app_settings');
  const merged = { ...DEFAULT_APP_SETTINGS };

  for (const row of rows) {
    if (row.setting_key && row.setting_value !== null) {
      merged[row.setting_key] = String(row.setting_value);
    }
  }

  return {
    app_name: merged.app_name || DEFAULT_APP_SETTINGS.app_name,
    app_tagline: merged.app_tagline || DEFAULT_APP_SETTINGS.app_tagline,
    login_title: merged.login_title || DEFAULT_APP_SETTINGS.login_title,
    login_subtitle: merged.login_subtitle || DEFAULT_APP_SETTINGS.login_subtitle,
    login_footer_text: merged.login_footer_text || DEFAULT_APP_SETTINGS.login_footer_text,
    allow_registration: merged.allow_registration !== 'false',
    show_demo_login: merged.show_demo_login !== 'false',
  };
}

export async function saveAppSettings(input) {
  const pool = getPool();
  await ensureExtendedSchema(pool);

  const entries = {
    app_name: String(input.app_name || DEFAULT_APP_SETTINGS.app_name).trim().slice(0, 60) || 'emoneyku',
    app_tagline: String(input.app_tagline || DEFAULT_APP_SETTINGS.app_tagline).trim().slice(0, 80),
    login_title: String(input.login_title || DEFAULT_APP_SETTINGS.login_title).trim().slice(0, 100),
    login_subtitle: String(input.login_subtitle || DEFAULT_APP_SETTINGS.login_subtitle).trim().slice(0, 240),
    login_footer_text: String(input.login_footer_text || DEFAULT_APP_SETTINGS.login_footer_text).trim().slice(0, 160),
    allow_registration: input.allow_registration === false ? 'false' : 'true',
    show_demo_login: input.show_demo_login === false ? 'false' : 'true',
  };

  for (const [key, value] of Object.entries(entries)) {
    await pool.execute(
      `INSERT INTO app_settings (setting_key, setting_value, updated_at)
       VALUES (?, ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = UTC_TIMESTAMP()`,
      [key, value]
    );
  }

  return getAppSettings();
}
