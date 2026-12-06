import { Inter } from 'next/font/google';
import { PwaManager } from '@/components/PwaManager';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#059669',
};

export const metadata = {
  title: 'emoneyku — Manajemen Arus Kas & Rekening',
  description: 'Aplikasi manajemen keuangan, arus kas, kategori, rekening, dan catat keluar masuk.',
  manifest: '/manifest.webmanifest',
  applicationName: 'emoneyku',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'emoneyku',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/favicon.png', sizes: '64x64', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="font-sans antialiased bg-background text-foreground">
        {children}
        <PwaManager />
      </body>
    </html>
  );
}
