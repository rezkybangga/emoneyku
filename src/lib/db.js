import mysql from 'mysql2/promise';

const globalForDb = globalThis;

function buildPoolConfig() {
  const useSsl = process.env.TIDB_SSL !== 'false';
  const sslConfig = useSsl ? { minVersion: 'TLSv1.2', rejectUnauthorized: true } : undefined;

  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    return {
      host: url.hostname,
      port: Number(url.port || 4000),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: url.pathname.replace(/^\//, '') || 'emoneyku',
      ssl: sslConfig,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      dateStrings: ['DATE'],
      timezone: 'Z',
    };
  }

  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USERNAME || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_DATABASE || 'emoneyku',
    ssl: sslConfig,
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0,
    dateStrings: ['DATE'],
    timezone: 'Z',
  };
}

export function getPool() {
  if (!globalForDb.__emoneykuPool) {
    globalForDb.__emoneykuPool = mysql.createPool(buildPoolConfig());
  }
  return globalForDb.__emoneykuPool;
}
