import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import * as schema from './schema.ts';

const MIGRATIONS = fileURLToPath(new URL('../../drizzle', import.meta.url));

export function connect(url: string | undefined) {
  if (!url) throw new Error('Database URL is missing. Copy .env.example to .env and fill it in.');
  const pool = new pg.Pool({ connectionString: url, connectionTimeoutMillis: 5000 });
  pool.on('error', (err) => console.error('Idle database connection failed:', err.message));
  return { pool, db: drizzle(pool, { schema }) };
}

export type Database = ReturnType<typeof connect>['db'];

export const runMigrations = (db: Database) => migrate(db, { migrationsFolder: MIGRATIONS });
