import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getAppSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const settings = await getAppSettings();
  return NextResponse.json({ user, settings });
}
