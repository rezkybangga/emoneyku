import { getAppSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export default async function manifest() {
  let appName = 'emoneyku';
  let description = 'Aplikasi manajemen keuangan, arus kas, rekening, dan catat keluar masuk.';

  try {
    const settings = await getAppSettings();
    if (settings?.app_name) appName = settings.app_name;
    if (settings?.app_tagline) description = `${appName} — ${settings.app_tagline}`;
  } catch {
    // Gunakan nilai default jika DB belum dikonfigurasi saat build
  }

  return {
    name: appName,
    short_name: appName.slice(0, 16),
    description,
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#f8fafc',
    theme_color: '#059669',
    lang: 'id',
    categories: ['finance', 'productivity'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Catat Keluar Masuk',
        short_name: 'Catat',
        url: '/transactions',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Atur Arus Kas',
        short_name: 'Arus Kas',
        url: '/cashflow',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Saldo & Rekening',
        short_name: 'Rekening',
        url: '/accounts',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
    ],
  };
}
