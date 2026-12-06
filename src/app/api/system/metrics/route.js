import os from 'os';
import { NextResponse } from 'next/server';
import { getSessionUser, isAdminOrAbove } from '@/lib/auth';
import { getPool } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  if (!isAdminOrAbove(user.role)) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 });
  }

  const cpus = os.cpus() || [];
  const cpuCount = Math.max(1, cpus.length);
  const load1m = os.loadavg()?.[0] || 0;
  let cpuPercent = Math.round((load1m / cpuCount) * 100);

  // Fallback jika loadavg 0 (mis. di beberapa environment container/serverless idle)
  if (cpuPercent <= 0) {
    const usage = process.cpuUsage();
    const totalMs = (usage.user + usage.system) / 1000;
    const uptimeMs = Math.max(1, process.uptime() * 1000);
    cpuPercent = Math.min(100, Math.max(1, Math.round((totalMs / uptimeMs) * 100)));
  } else {
    cpuPercent = Math.min(100, cpuPercent);
  }

  const totalMemBytes = os.totalmem() || 1;
  const freeMemBytes = os.freemem() || 0;
  const usedMemBytes = Math.max(0, totalMemBytes - freeMemBytes);
  const memPercent = Math.min(100, Math.round((usedMemBytes / totalMemBytes) * 100));

  let dbUsedBytes = 0;
  let dbRows = 0;
  let dbTables = 0;

  try {
    const pool = getPool();
    const [rows] = await pool.execute(
      `SELECT
         COALESCE(SUM(DATA_LENGTH + INDEX_LENGTH), 0) AS total_bytes,
         COALESCE(SUM(TABLE_ROWS), 0) AS total_rows,
         COUNT(*) AS table_count
       FROM INFORMATION_SCHEMA.TABLES
       WHERE TABLE_SCHEMA = DATABASE()`
    );
    if (rows.length > 0) {
      dbUsedBytes = Number(rows[0].total_bytes || 0);
      dbRows = Number(rows[0].total_rows || 0);
      dbTables = Number(rows[0].table_count || 0);
    }
  } catch {
    // Biarkan 0 jika query INFORMATION_SCHEMA gagal sementara
  }

  const limitMb = Number(process.env.TIDB_STORAGE_LIMIT_MB || 5120); // Default 5 GB TiDB Serverless Free
  const usedMb = Number((dbUsedBytes / (1024 * 1024)).toFixed(2));
  const storagePercent = limitMb > 0 ? Math.min(100, Number(((usedMb / limitMb) * 100).toFixed(2))) : 0;

  return NextResponse.json({
    cpu: {
      percent: cpuPercent,
      cores: cpuCount,
      load_1m: Number(load1m.toFixed(2)),
    },
    memory: {
      percent: memPercent,
      used_mb: Math.round(usedMemBytes / (1024 * 1024)),
      total_mb: Math.round(totalMemBytes / (1024 * 1024)),
    },
    storage: {
      used_bytes: dbUsedBytes,
      used_mb: usedMb,
      limit_mb: limitMb,
      percent: storagePercent,
      tables: dbTables,
      rows: dbRows,
    },
  });
}
