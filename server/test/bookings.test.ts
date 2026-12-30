import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import pg from 'pg';
import { connect, runMigrations, type Database } from '../src/db/client.ts';
import { bookings, requests } from '../src/db/schema.ts';

type Status = (typeof bookings.$inferSelect)['status'];

const url = process.env.TEST_DATABASE_URL;
let pool: pg.Pool;
let db: Database;
let requestId: number;

// These tests erase data, so refuse to run on anything but a *_test database.
before(async () => {
  const name = url ? new URL(url).pathname.slice(1) : '';
  assert.match(name, /^\w+_test$/, 'TEST_DATABASE_URL must name a database ending in _test');

  const adminUrl = new URL(url!);
  adminUrl.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: adminUrl.href });
  await admin.connect();
  try {
    const found = await admin.query('select 1 from pg_database where datname = $1', [name]);
    if (found.rowCount === 0) await admin.query(`create database "${name}"`);
  } finally {
    await admin.end();
  }

  ({ pool, db } = connect(url));
  await runMigrations(db);
});

after(() => pool?.end());

beforeEach(async () => {
  await db.execute(sql`truncate requests restart identity cascade`);
  const [row] = await db
    .insert(requests)
    .values({ name: 'Test', email: 'test@example.com' })
    .returning();
  requestId = row!.id;
});

const at = (hour: number, day = '2027-05-01') =>
  new Date(`${day}T${String(hour).padStart(2, '0')}:00:00-04:00`);

async function book(start: number, end: number, day?: string) {
  const [row] = await db
    .insert(bookings)
    .values({ requestId, startsAt: at(start, day), endsAt: at(end, day) })
    .returning();
  return row!.id;
}

const setStatus = (id: number, status: Status) =>
  db.update(bookings).set({ status }).where(eq(bookings.id, id));

const pgError = (err: unknown) =>
  ((err as Error).cause ?? err) as { code?: string; constraint?: string };

const slotTaken = (err: unknown) => {
  assert.equal(pgError(err).code, '23P01');
  assert.equal(pgError(err).constraint, 'bookings_no_overlap');
  return true;
};

const failsWith = (code: string) => (err: unknown) => {
  assert.equal(pgError(err).code, code);
  return true;
};

test('a pending booking blocks every kind of overlap', async () => {
  await book(12, 15);
  for (const [start, end] of [[12, 15], [11, 13], [14, 16], [13, 14], [11, 16]] as const) {
    await assert.rejects(book(start, end), slotTaken, `${start}-${end}`);
  }
});

test('a confirmed booking blocks overlap', async () => {
  await setStatus(await book(9, 11), 'confirmed');
  await assert.rejects(book(10, 12), slotTaken);
});

test('back-to-back bookings and other days are allowed', async () => {
  await book(12, 15);
  await book(9, 12);
  await book(15, 17);
  await book(12, 15, '2027-05-02');
});

test('declining or cancelling frees the slot', async () => {
  for (const [status, day] of [['declined', '2027-05-01'], ['cancelled', '2027-05-02']] as const) {
    const first = await book(9, 11, day);
    await setStatus(first, status);
    await book(9, 11, day);
    await assert.rejects(setStatus(first, 'confirmed'), slotTaken);
  }
});

test('a booking can be lengthened only into free time', async () => {
  const id = await book(9, 11);
  await book(13, 15);
  const extend = (end: number) =>
    db.update(bookings).set({ endsAt: at(end) }).where(eq(bookings.id, id));
  await extend(13);
  await assert.rejects(extend(14), slotTaken);
});

test('invalid dates, times and unknown requests are rejected', async () => {
  await assert.rejects(book(11, 9), failsWith('23514'));
  await assert.rejects(
    db.insert(bookings).values({ requestId: 999, startsAt: at(9), endsAt: at(11) }),
    failsWith('23503'),
  );
  await assert.rejects(
    db.execute(sql`insert into bookings (request_id, starts_at, ends_at)
      values (${requestId}, '2027-02-30 09:00-05', '2027-02-30 11:00-05')`),
    failsWith('22008'),
  );
});

test('only one of many simultaneous requests gets the slot', async () => {
  const results = await Promise.allSettled(Array.from({ length: 8 }, () => book(9, 11)));
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(await db.$count(bookings), 1);
  for (const r of results) {
    // Postgres may settle a simultaneous clash as a deadlock (40P01) instead.
    if (r.status === 'rejected') assert.match(pgError(r.reason).code ?? '', /^(23P01|40P01)$/);
  }
});

test('a second request waits for an unfinished one, then is refused', async () => {
  const first = await pool.connect();
  try {
    await first.query('begin');
    await first.query(
      'insert into bookings (request_id, starts_at, ends_at) values ($1, $2, $3)',
      [requestId, at(9), at(11)],
    );
    let settled = false;
    const second = book(10, 12).finally(() => { settled = true; });
    const refused = assert.rejects(second, slotTaken);
    await new Promise((resolve) => setTimeout(resolve, 200));
    assert.equal(settled, false);
    await first.query('commit');
    await refused;
  } finally {
    first.release();
  }
});
