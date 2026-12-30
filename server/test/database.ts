import assert from 'node:assert/strict';
import pg from 'pg';
import { connect, runMigrations } from '../src/db/client.ts';

// Test files run at the same time, so each one passes its own label to get its
// own database. It is recreated on every run, so only *_test names are accepted.
export async function openTestDatabase(label?: string) {
  const url = new URL(process.env.TEST_DATABASE_URL ?? '');
  let name = url.pathname.slice(1);
  assert.match(name, /^\w+_test$/, 'TEST_DATABASE_URL must name a database ending in _test');
  if (label) name = name.replace(/_test$/, `_${label}_test`);

  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  try {
    await admin.query(`drop database if exists "${name}" with (force)`);
    await admin.query(`create database "${name}"`);
  } finally {
    await admin.end();
  }

  url.pathname = `/${name}`;
  const connection = connect(url.href);
  try {
    await runMigrations(connection.db);
  } catch (err) {
    await connection.pool.end();
    throw err;
  }
  return connection;
}
