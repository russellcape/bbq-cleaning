import { connect, runMigrations } from './client.ts';

const { pool, db } = connect(process.env.DATABASE_URL);
try {
  await runMigrations(db);
  console.log('Database is up to date.');
} finally {
  await pool.end();
}
