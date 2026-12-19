import crypto from 'crypto';
import webpush from 'web-push';
import { ensureExtendedSchema } from '@/lib/schema';

export function hashEndpoint(endpoint) {
  return crypto.createHash('sha256').update(String(endpoint || '')).digest('hex');
}

/**
 * Mengambil pasangan VAPID key (dari env atau otomatis dibuat & disimpan sekali di app_settings).
 */
export async function getVapidConfig(pool) {
  await ensureExtendedSchema(pool);

  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@emoneyku.id';

  if (envPub && envPriv) {
    webpush.setVapidDetails(subject, envPub, envPriv);
    return { publicKey: envPub, privateKey: envPriv, subject };
  }

  const [rows] = await pool.execute(
    "SELECT setting_key, setting_value FROM app_settings WHERE setting_key IN ('vapid_public_key', 'vapid_private_key')"
  );
  const map = Object.fromEntries(rows.map((r) => [r.setting_key, r.setting_value]));

  let publicKey = map.vapid_public_key;
  let privateKey = map.vapid_private_key;

  if (!publicKey || !privateKey) {
    const generated = webpush.generateVAPIDKeys();
    publicKey = generated.publicKey;
    privateKey = generated.privateKey;

    await pool.execute(
      `INSERT INTO app_settings (setting_key, setting_value, updated_at)
       VALUES ('vapid_public_key', ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = UTC_TIMESTAMP()`,
      [publicKey]
    );
    await pool.execute(
      `INSERT INTO app_settings (setting_key, setting_value, updated_at)
       VALUES ('vapid_private_key', ?, UTC_TIMESTAMP())
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_at = UTC_TIMESTAMP()`,
      [privateKey]
    );
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  return { publicKey, privateKey, subject };
}

export async function sendWebPushToUser(pool, userId, payloadObj) {
  await getVapidConfig(pool);

  const [subs] = await pool.execute(
    'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = ?',
    [userId]
  );

  if (subs.length === 0) {
    return { sent: 0, failed: 0, totalDevices: 0 };
  }

  const payload = JSON.stringify({
    title: payloadObj.title || 'emoneyku',
    body: payloadObj.body || '',
    url: payloadObj.url || '/vehicles',
    tag: payloadObj.tag || 'emoneyku-reminder',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
  });

  let sent = 0;
  let failed = 0;

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        },
        payload
      );
      sent += 1;
    } catch (err) {
      failed += 1;
      const code = Number(err?.statusCode || 0);
      // Hapus langganan yang sudah tidak valid/kedaluwarsa
      if (code === 404 || code === 410) {
        await pool.execute('DELETE FROM push_subscriptions WHERE id = ?', [sub.id]).catch(() => {});
      }
    }
  }

  return { sent, failed, totalDevices: subs.length };
}
