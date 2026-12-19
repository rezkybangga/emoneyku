import { NextResponse } from 'next/server';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getAppSettings, saveAppSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(user.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat mengakses pengaturan aplikasi.' }, { status: 403 });
  }

  const settings = await getAppSettings();
  return NextResponse.json({ settings });
}

export async function PUT(request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  if (!isAdminOrAbove(user.role)) {
    return NextResponse.json({ message: 'Hanya admin atau superadmin yang dapat mengubah pengaturan aplikasi.' }, { status: 403 });
  }

  const body = await request.json();
  const updated = await saveAppSettings(body);
  return NextResponse.json({
    settings: updated,
    message: 'Pengaturan aplikasi & laman login berhasil disimpan.',
  });
}
