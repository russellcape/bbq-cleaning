import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { bookings, emails, requests } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

const PASSWORD = 'charcoal-and-lemon';
type Status = (typeof bookings.$inferSelect)['status'];
let api: TestApi;
let cookie: string;

before(async () => {
  const mail = { ownerEmail: 'owner@example.com', siteUrl: 'https://bbq.example' };
  api = await startApi('decision_emails', PASSWORD, mail);
  const res = await fetch(`${api.baseUrl}/api/admin/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0]!;
});

after(() => api?.close());

beforeEach(async () => {
  await api.db.execute(sql`truncate requests, emails restart identity cascade`);
  await api.db.insert(requests).values({
    name: 'Buy at https://spam.example',
    email: 'zoe@example.com',
    phone: '514-555-0000',
    address: '12 rue Test',
  });
});

async function book(status: Status, from = '08:00', to = '10:00') {
  const at = (time: string) => new Date(`2030-05-01T${time}:00-04:00`);
  const [row] = await api.db
    .insert(bookings)
    .values({ requestId: 1, startsAt: at(from), endsAt: at(to), minutes: 120, status })
    .returning();
  return row!.id;
}

async function put(path: string, body: object) {
  const res = await fetch(`${api.baseUrl}/api/admin/bookings/${path}`, {
    method: 'PUT',
    headers: { cookie, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as { emailed?: boolean } };
}

async function onlyEmail() {
  const [email, ...others] = await api.db.select().from(emails);
  assert.equal(others.length, 0);
  assert.equal(email!.to, 'zoe@example.com');
  assert.equal(email!.replyTo, 'owner@example.com');
  assert.doesNotMatch(email!.text, /spam/, 'the name could be spam, so it is left out');
  return email!;
}

const TIME = 'Wednesday, May 1, 2030, arrival between 8 a.m. and 10 a.m.';

test('confirming sends the time and address', async () => {
  const res = await put(`${await book('pending')}/status`, { status: 'confirmed' });
  assert.equal(res.body.emailed, true);
  const email = await onlyEmail();
  assert.equal(email.subject, 'Your appointment is confirmed');
  assert.ok(email.text.includes(TIME) && email.text.includes('12 rue Test'));
});

test('declining and cancelling send the note and a link to pick another time', async () => {
  for (const [from, status, subject] of [
    ['pending', 'declined', 'We cannot make the time you asked for'],
    ['confirmed', 'cancelled', 'Your appointment is cancelled'],
  ] as const) {
    await api.db.execute(sql`truncate bookings, emails restart identity`);
    await put(`${await book(from)}/status`, { status, note: " I'm away that week. " });
    const email = await onlyEmail();
    assert.equal(email.subject, subject);
    for (const text of [TIME, "I'm away that week.", 'https://bbq.example/#request']) {
      assert.ok(email.text.includes(text), text);
    }
  }
});

test('the owner can decide without emailing', async () => {
  const id = await book('pending');
  const res = await put(`${id}/status`, { status: 'declined', tellCustomer: false });
  assert.deepEqual([res.status, res.body.emailed], [200, false]);
  assert.equal(await api.db.$count(emails), 0);
});

test('a new length is sent only for confirmed bookings that really changed', async () => {
  const pending = await book('pending');
  assert.equal((await put(`${pending}/length`, { minutes: 180 })).body.emailed, false);
  const confirmed = await book('confirmed', '14:00', '16:00');
  assert.equal((await put(`${confirmed}/length`, { minutes: 120 })).body.emailed, false);
  assert.equal(await api.db.$count(emails), 0);

  assert.equal((await put(`${confirmed}/length`, { minutes: 180 })).body.emailed, true);
  const email = await onlyEmail();
  assert.equal(email.subject, 'Your appointment has a new estimated length');
  assert.match(email.text, /between 2 p\.m\. and 4 p\.m\.\nEstimated length: 3 hours/);
});

test('refused changes send nothing', async () => {
  const id = await book('declined');
  await book('pending', '09:00', '11:00');
  assert.equal((await put(`${id}/status`, { status: 'confirmed' })).status, 409);
  assert.equal((await put(`${id}/status`, { status: 'cancelled' })).status, 409);
  const tooLong = { status: 'confirmed', note: 'x'.repeat(501) };
  assert.equal((await put(`${id}/status`, tooLong)).status, 400);
  assert.equal(await api.db.$count(emails), 0);
});
