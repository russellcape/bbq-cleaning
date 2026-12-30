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

async function book(from: string, to: string, status: Status = 'pending', day?: string) {
  const [row] = await api.db
    .insert(bookings)
    .values({ requestId: 1, startsAt: at(from, day), endsAt: at(to, day), status })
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
  const id = await book('09:00', '11:00');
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
      const id = await book('09:00', '11:00', from);
      const ok = allowed.some(([a, b]) => a === from && b === to);
      assert.equal((await decide(id, to)).status, ok ? 200 : 409, `${from} to ${to}`);
      assert.equal((await load(id)).status, ok ? to : from);
    }
  }
});

test('a closed booking can return only if its time and travel are still free', async () => {
  const id = await book('09:00', '11:00', 'declined');
  const other = await book('11:00', '13:00');
  const refused = await decide(id, 'confirmed');
  assert.equal(refused.status, 409);
  assert.match(refused.message, /taken this time/);
  await decide(other, 'declined');
  assert.equal((await decide(id, 'confirmed')).status, 200);
});

test('changes the length when there is room', async () => {
  const id = await book('09:00', '11:00');
  await book('13:30', '15:30', 'confirmed');
  assert.equal((await lengthen(id, 4)).status, 200);
  assert.equal((await load(id)).endsAt.getTime(), at('13:00').getTime());
  assert.equal((await lengthen(id, 2)).status, 200);
  assert.equal((await load(id)).endsAt.getTime(), at('11:00').getTime());
});

test('refuses a length that hits closing time, a booking or travel time', async () => {
  const late = await book('17:00', '19:00');
  assert.equal((await lengthen(late, 3)).status, 200);
  assert.match((await lengthen(late, 4)).message, /closing time/);

  const early = await book('09:00', '11:00');
  await book('12:00', '14:00');
  const refused = await lengthen(early, 3); // ends exactly when the next begins
  assert.equal(refused.status, 409);
  assert.match(refused.message, /travel time/);
  assert.equal((await load(early)).endsAt.getTime(), at('11:00').getTime());
});

test('refuses closed, past and unknown bookings, and bad input', async () => {
  const declined = await book('09:00', '11:00', 'declined');
  assert.equal((await lengthen(declined, 3)).status, 409);
  const past = await book('09:00', '11:00', 'pending', '2020-05-01');
  assert.match((await decide(past, 'confirmed')).message, /already over/);
  for (const id of [999, 'abc']) assert.equal((await decide(id, 'confirmed')).status, 404);
  assert.equal((await decide(declined, 'pending')).status, 400);
  assert.equal((await lengthen(declined, 5)).status, 400);
});

test('two bookings cannot both grow into the same time', async () => {
  // Restoring one and lengthening the other would clash, so only one may win.
  const first = await book('09:00', '11:00');
  const second = await book('12:00', '14:00', 'cancelled');
  const results = await Promise.all([lengthen(first, 3), decide(second, 'confirmed')]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
});
