import { NextResponse } from 'next/server';
import { getEffectiveContext } from '@/lib/auth';
import { getAppSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getEffectiveContext();
  if (!ctx) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const settings = await getAppSettings();
  return NextResponse.json({
    user: ctx.sessionUser,
    targetUser: ctx.targetUser,
    isActingAs: ctx.isActingAs,
    settings,
  });
}
