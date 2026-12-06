import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === 'superadmin') {
      redirect('/superadmin');
    }
    redirect('/dashboard');
  }
  redirect('/login');
}
