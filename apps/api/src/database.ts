import { PrismaMariaDb } from '@prisma/adapter-mariadb';
/** ITER-00 checks connectivity through the official adapter; no generated ORM client yet. */
export async function checkDatabase(databaseUrl: string,rsaPublicKeyFile=''): Promise<void> {
  const url = new URL(databaseUrl);
  const factory = new PrismaMariaDb({
    host: url.hostname, port: Number(url.port || '3306'),
    user: decodeURIComponent(url.username), password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)), connectionLimit: 1,...(rsaPublicKeyFile?{cachingRsaPublicKey:rsaPublicKeyFile}:{}),
    timezone: '+00:00', initSql: "SET time_zone = '+00:00'",
    connectTimeout: 2000, acquireTimeout: 2500, socketTimeout: 2500,
  });
  const adapter = await factory.connect();
  try { await adapter.queryRaw({ sql: 'SELECT 1', args: [], argTypes: [] }); }
  finally { await adapter.dispose(); }
}
export const DATABASE_CHECK = Symbol('DATABASE_CHECK');
export type DatabaseCheck = () => Promise<void>;
