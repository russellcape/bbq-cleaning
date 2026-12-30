import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import type pg from 'pg';
import type { Database } from '../src/db/client.ts';
import { emails } from '../src/db/schema.ts';
import { MAX_ATTEMPTS, queueEmail, sendDueEmails } from '../src/email/outbox.ts';
import { createSend, type Message } from '../src/email/transport.ts';
import { openTestDatabase } from './database.ts';

let pool: pg.Pool;
let db: Database;

before(async () => {
  ({ pool, db } = await openTestDatabase('outbox'));
});

after(() => pool?.end());

beforeEach(() => db.execute(sql`truncate emails restart identity`));

const message = (subject: string): Message => ({
  to: 'alex@example.com',
  subject,
  text: 'Hello',
  replyTo: null,
});

const later = (minutes: number) => new Date(Date.now() + minutes * 60_000);
const fails = async () => {
  throw new Error('connection refused');
};

function recorder() {
  const subjects: string[] = [];
  const send = async ({ subject }: Message) => {
    subjects.push(subject);
  };
  return { subjects, send };
}

test('sends waiting emails once, oldest first', async () => {
  await queueEmail(db, message('first'));
  await queueEmail(db, message('second'));
  const { subjects, send } = recorder();
  assert.equal(await sendDueEmails(db, send, later(1)), 2);
  assert.equal(await sendDueEmails(db, send, later(9999)), 0);
  assert.deepEqual(subjects, ['first', 'second']);
  assert.ok((await db.select().from(emails)).every((email) => email.sentAt));
});

test('does not send an email whose change was not saved', async () => {
  await assert.rejects(
    db.transaction(async (tx) => {
      await queueEmail(tx, message('never'));
      throw new Error('booking failed');
    }),
  );
  assert.equal(await db.$count(emails), 0);
});

test('keeps a failed email and tries again later', async (t) => {
  t.mock.method(console, 'error', () => {});
  await queueEmail(db, message('retry'));
  const { subjects, send } = recorder();
  const now = later(1);
  assert.equal(await sendDueEmails(db, fails, now), 0);
  const [waiting] = await db.select().from(emails);
  assert.equal(waiting!.lastError, 'connection refused');
  assert.equal(waiting!.sentAt, null);

  assert.equal(await sendDueEmails(db, send, now), 0, 'not before its next try');
  assert.equal(await sendDueEmails(db, send, new Date(now.getTime() + 60_000)), 1);
  assert.deepEqual(subjects, ['retry']);
});

test('one bad email does not hold up the others', async (t) => {
  t.mock.method(console, 'error', () => {});
  await queueEmail(db, message('bad'));
  await queueEmail(db, message('good'));
  const { subjects, send } = recorder();
  const picky = (m: Message) => (m.subject === 'bad' ? fails() : send(m));
  assert.equal(await sendDueEmails(db, picky, later(1)), 1);
  assert.deepEqual(subjects, ['good']);
});

test('gives up after about a day, but keeps the email', async (t) => {
  t.mock.method(console, 'error', () => {});
  await queueEmail(db, message('hopeless'));
  let tries = 0;
  const count = async () => {
    tries++;
    await fails();
  };
  for (let hour = 0; hour < 100; hour++) await sendDueEmails(db, count, later(1 + hour * 60));
  assert.equal(tries, MAX_ATTEMPTS);
  assert.equal(await db.$count(emails), 1);
});

test('two servers never send the same email', async () => {
  for (let i = 0; i < 10; i++) await queueEmail(db, message(`email ${i}`));
  const { subjects, send } = recorder();
  const slow = async (m: Message) => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    await send(m);
  };
  const now = later(1);
  const counts = await Promise.all([1, 2, 3].map(() => sendDueEmails(db, slow, now)));
  assert.equal(counts.reduce((a, b) => a + b), 10);
  assert.equal(new Set(subjects).size, 10);
});

test('email is off until it is set up', () => {
  assert.equal(createSend({}), null);
  assert.equal(createSend({ SMTP_URL: 'smtp://127.0.0.1:1025' }), null);
});
