import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import type pg from 'pg';
import type { Database } from '../src/db/client.ts';
import { bookings, emails, photos, requests, visits } from '../src/db/schema.ts';
import { closingTime, dayProblem, latestFinish, montrealDate, visitsOn } from '../src/schedule/openTimes.ts';
import { addSampleData, clearSampleData, NotEmptyError } from '../src/sample/sample.ts';
import { openTestDatabase } from './database.ts';

let pool: pg.Pool;
let db: Database;
let dir: string;

before(async () => {
  ({ pool, db } = await openTestDatabase('sample'));
});

after(() => pool?.end());

beforeEach(async () => {
  await db.execute(sql`truncate requests, emails, visits restart identity cascade`);
  if (dir) await rm(dir, { recursive: true });
  dir = await mkdtemp(join(tmpdir(), 'bbq-sample-'));
});

after(() => rm(dir, { recursive: true }));

const real = { name: 'Alex', email: 'alex@example.com', phone: '514-555-1234' };

test('sample bookings follow the booking rules on any date', async () => {
  // Includes both clock changes and a new year.
  for (const day of ['2026-12-30', '2027-03-12', '2027-11-05', '2027-07-01']) {
    const now = new Date(`${day}T23:30:00-04:00`);
    await addSampleData(db, dir, now);
    const rows = await db.select().from(bookings);
    const active = rows.filter((b) => b.status === 'pending' || b.status === 'confirmed');
    for (const booking of active) {
      const date = montrealDate(booking.startsAt);
      assert.equal(dayProblem(date, visitsOn(date, active)), null, day);
    }
    for (const { startsAt, endsAt, minutes, createdAt } of rows) {
      assert.ok(latestFinish({ endsAt, minutes }) <= closingTime(montrealDate(startsAt)), day);
      assert.ok(createdAt < startsAt, day);
    }
    await clearSampleData(db, dir);
  }
});

test('refuses to add anything when there are requests', async () => {
  await db.insert(requests).values(real);
  await assert.rejects(addSampleData(db, dir), NotEmptyError);
  assert.equal(await db.$count(requests), 1);
  assert.deepEqual(await readdir(dir), []);
});

test('clearing removes every sample entry and keeps everything else', async () => {
  const added = await addSampleData(db, dir);
  assert.equal((await readdir(dir)).length, await db.$count(photos));

  const [mine] = await db.insert(requests).values(real).returning();
  const startsAt = new Date('2030-05-01T13:00:00Z');
  const endsAt = new Date('2030-05-01T15:00:00Z');
  await db.insert(bookings).values({ requestId: mine!.id, startsAt, endsAt, minutes: 120 });
  const email = { subject: 'Hello', text: 'Hello' };
  await db.insert(emails).values([
    { ...email, to: 'customer1@sample.example' },
    { ...email, to: 'owner@example.com', replyTo: 'customer1@sample.example' },
    { ...email, to: real.email },
    { ...email, to: 'owner@example.com', replyTo: real.email },
  ]);

  assert.ok((await db.$count(visits)) > 0);
  await db.insert(visits).values({ id: randomUUID(), language: 'en', device: 'mobile' });

  assert.equal(await clearSampleData(db, dir), added);
  assert.equal(await db.$count(visits), 1);
  assert.deepEqual(await db.select().from(requests), [mine]);
  assert.equal(await db.$count(bookings), 1);
  assert.equal(await db.$count(photos), 0);
  assert.equal(await db.$count(emails), 2);
  assert.deepEqual(await readdir(dir), []);
  assert.equal(await clearSampleData(db, dir), 0, 'safe to run twice');
});
