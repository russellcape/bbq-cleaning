import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { bookings, requests } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

const PASSWORD = 'charcoal-and-lemon';
type Status = (typeof bookings.$inferSelect)['status'];
let api: TestApi;
let cookie: string;

before(async () => {
  api = await startApi('decisions', PASSWORD);
  const res = await fetch(`${api.baseUrl}/api/admin/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0]!;
});

after(() => api?.close());

beforeEach(async () => {
  await api.db.execute(sql`truncate requests restart identity cascade`);
  await api.db.insert(requests).values({ name: 'A', email: 'a@example.com', phone: '1' });
});

const at = (time: string, day = '2030-05-01') => new Date(`${day}T${time}:00-04:00`);

// Books an arrival window of two hours.
async function book(from: string, hours = 2, status: Status = 'pending', day?: string) {
  const startsAt = at(from, day);
  const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
  const [row] = await api.db
    .insert(bookings)
    .values({ requestId: 1, startsAt, endsAt, minutes: hours * 60, status })
    .returning();
  return row!.id;
}

async function put(path: string, body: unknown, as = cookie) {
  const res = await fetch(`${api.baseUrl}/api/admin/bookings/${path}`, {
    method: 'PUT',
    headers: { cookie: as, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as { errors?: { form?: string } };
  return { status: res.status, message: data.errors?.form ?? '' };
}

const decide = (id: number | string, status: string) => put(`${id}/status`, { status });
const lengthen = (id: number | string, hours: number) =>
  put(`${id}/length`, { minutes: hours * 60 });
const load = async (id: number) =>
  (await api.db.select().from(bookings).where(eq(bookings.id, id)))[0]!;

test('needs a signed-in owner', async () => {
  const id = await book('08:00');
  assert.equal((await put(`${id}/status`, { status: 'confirmed' }, '')).status, 401);
  assert.equal((await put(`${id}/length`, { minutes: 180 }, '')).status, 401);
  assert.equal((await load(id)).status, 'pending');
});

test('allows only sensible decisions', async () => {
  const allowed: [Status, Status][] = [
    ['pending', 'confirmed'],
    ['pending', 'declined'],
    ['confirmed', 'cancelled'],
    ['declined', 'confirmed'],
    ['cancelled', 'confirmed'],
  ];
  for (const from of ['pending', 'confirmed', 'declined', 'cancelled'] as const) {
    for (const to of ['confirmed', 'declined', 'cancelled'] as const) {
      await api.db.delete(bookings);
      const id = await book('08:00', 2, from);
      const ok = allowed.some(([a, b]) => a === from && b === to);
      assert.equal((await decide(id, to)).status, ok ? 200 : 409, `${from} to ${to}`);
      assert.equal((await load(id)).status, ok ? to : from);
    }
  }
});

test('a closed booking can return only if the day still has room', async () => {
  const id = await book('08:00', 2, 'declined');
  const sameWindow = await book('08:00');
  const refused = await decide(id, 'confirmed');
  assert.equal(refused.status, 409);
  assert.match(refused.message, /taken this time/);
  await decide(sameWindow, 'declined');
  assert.equal((await decide(id, 'confirmed')).status, 200);

  await lengthen(id, 4);
  const midday = await book('11:00', 4, 'cancelled');
  await book('14:00');
  assert.equal((await decide(midday, 'confirmed')).status, 409, 'late for the afternoon');
});

test('changes the length without moving the window', async () => {
  const id = await book('08:00');
  await book('14:00', 2, 'confirmed');
  assert.equal((await lengthen(id, 6)).status, 200);
  const booking = await load(id);
  assert.equal(booking.minutes, 360);
  assert.equal(booking.endsAt.getTime(), at('10:00').getTime());
  assert.equal((await lengthen(id, 2)).status, 200);
  assert.equal((await load(id)).minutes, 120);
});

test('refuses a length that runs past closing or makes the next job late', async () => {
  const late = await book('14:00');
  assert.equal((await lengthen(late, 6)).status, 200);
  assert.match((await lengthen(late, 7)).message, /closing time/);

  const early = await book('08:00');
  const refused = await lengthen(early, 8);
  assert.equal(refused.status, 409);
  assert.match(refused.message, /late for the next booking/);
  assert.equal((await load(early)).minutes, 120);
});

test('refuses closed, past and unknown bookings, and bad input', async () => {
  const declined = await book('08:00', 2, 'declined');
  assert.equal((await lengthen(declined, 3)).status, 409);
  const past = await book('08:00', 2, 'pending', '2020-05-01');
  assert.match((await decide(past, 'confirmed')).message, /already over/);
  for (const id of [999, 'abc']) assert.equal((await decide(id, 'confirmed')).status, 404);
  assert.equal((await decide(declined, 'pending')).status, 400);
  assert.equal((await lengthen(declined, 9)).status, 400);
});

test('two bookings cannot both grow into the same time', async () => {
  // Restoring one and lengthening the other would clash, so only one may win.
  const first = await book('08:00');
  const second = await book('11:00', 2, 'cancelled');
  const results = await Promise.all([lengthen(first, 6), decide(second, 'confirmed')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});
