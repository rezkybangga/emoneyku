import { NextResponse } from 'next/server';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const pool = getPool();
    await pool.query('SELECT 1');
    return NextResponse.json({ status: 'ok', database: 'tidb-cloud' });
  } catch (err) {
    return NextResponse.json(
      { status: 'error', message: err.message || 'Database unreachable' },
      { status: 500 }
    );
  }
}
