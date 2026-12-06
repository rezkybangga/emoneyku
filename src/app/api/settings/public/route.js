import { NextResponse } from 'next/server';
import { getAppSettings } from '@/lib/settings';
import { DEFAULT_APP_SETTINGS } from '@/lib/schema';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json({ settings });
  } catch {
    return NextResponse.json({
      settings: {
        ...DEFAULT_APP_SETTINGS,
        allow_registration: true,
        show_demo_login: true,
      },
    });
  }
}
