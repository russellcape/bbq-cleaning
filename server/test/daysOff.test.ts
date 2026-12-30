import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { bookings, daysOff, requests } from '../src/db/schema.ts';
import { montrealDate, openTimes } from '../src/schedule/openTimes.ts';
import { startApi, type TestApi } from './api.ts';

const PASSWORD = 'charcoal-and-lemon';
let api: TestApi;
let cookie: string;

const inDays = (days: number) => montrealDate(new Date()).add({ days }).toString();
const nineOn = (date: string) =>
  Temporal.PlainDateTime.from(`${date}T09:00`).toZonedDateTime('America/Toronto');

before(async () => {
  api = await startApi('days_off', PASSWORD);
  const res = await fetch(`${api.baseUrl}/api/admin/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0]!;
});

after(() => api?.close());

beforeEach(() => api.db.execute(sql`truncate requests, days_off restart identity cascade`));

async function call(method: string, path = '', body?: unknown, as = cookie) {
  const res = await fetch(`${api.baseUrl}/api/admin/days-off${path}`, {
    method,
    headers: { cookie: as, 'content-type': 'application/json' },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
  return { status: res.status, body: (await res.json()) as any };
}

const block = (startsOn: string, endsOn = '', note = '') =>
  call('POST', '', { startsOn, endsOn, note });

async function timesOn(date: string) {
  const res = await fetch(
    `${api.baseUrl}/api/schedule/open-times?bbqSize=small&condition=normal`,
  );
  const body = (await res.json()) as any;
  assert.doesNotMatch(JSON.stringify(body), /Secret/);
  return body.days.find((day: any) => day.date === date).times.length as number;
}

async function bookOnline(date: string, name = 'Alex') {
  const form = new FormData();
  const startsAt = nineOn(date).toString({ timeZoneName: 'never' });
  const values = { name, email: 'a@example.com', phone: '514-555-1234', address: '1 rue A' };
  for (const [key, value] of Object.entries({ ...values, bbqSize: 'small', condition: 'normal', startsAt })) {
    form.append(key, value);
  }
  return (await fetch(api.requestsUrl, { method: 'POST', body: form })).status;
}

test('openTimes empties days off, first and last day included', () => {
  const now = new Date('2027-06-01T12:00:00-04:00');
  const off = [{ startsOn: '2027-06-05', endsOn: '2027-06-07' }];
  const days = openTimes(now, 120, [], off);
  assert.equal(days.length, 61);
  const empty = days.slice(2).filter((day) => day.times.length === 0).map((day) => day.date);
  assert.deepEqual(empty, ['2027-06-05', '2027-06-06', '2027-06-07']);
});

test('needs a signed-in owner', async () => {
  for (const [method, path] of [['GET', ''], ['POST', ''], ['DELETE', '/1']] as const) {
    const body = method === 'POST' ? { startsOn: inDays(5) } : undefined;
    assert.equal((await call(method, path, body, '')).status, 401);
  }
  assert.equal(await api.db.$count(daysOff), 0);
});

test('blocks a day for customers, then opens it again', async () => {
  assert.equal((await block(inDays(10), '', 'Secret holiday')).status, 201);
  assert.equal(await timesOn(inDays(9)), 19);
  assert.equal(await timesOn(inDays(10)), 0);
  assert.equal(await timesOn(inDays(11)), 19);
  assert.equal(await bookOnline(inDays(10)), 409);
  assert.equal(await bookOnline(inDays(11)), 201);

  const { body } = await call('GET');
  assert.equal(body.today, inDays(0));
  assert.deepEqual(body.daysOff, [
    { id: 1, startsOn: inDays(10), endsOn: inDays(10), note: 'Secret holiday', bookings: [] },
  ]);
  assert.equal((await call('DELETE', '/1')).status, 200);
  assert.equal(await bookOnline(inDays(10)), 201);
});

test('keeps existing bookings and points them out', async () => {
  await bookOnline(inDays(10), 'First Day');
  await bookOnline(inDays(12), 'Last Day');
  await bookOnline(inDays(13), 'Day After');
  await bookOnline(inDays(11), 'Declined');
  await api.db.execute(sql`update bookings set status = 'declined' where request_id = 4`);
  await block(inDays(10), inDays(12));

  const { body } = await call('GET');
  assert.deepEqual(body.daysOff[0].bookings.map((b: any) => b.name), ['First Day', 'Last Day']);
  assert.equal(await api.db.$count(bookings), 4);
});

test('a booking and a day off at the same moment never slip past each other', async () => {
  const [booked] = await Promise.all([bookOnline(inDays(10)), block(inDays(10))]);
  const { body } = await call('GET');
  assert.equal(body.daysOff[0].bookings.length, booked === 201 ? 1 : 0);
  assert.equal(await api.db.$count(requests), booked === 201 ? 1 : 0);
});

test('explains invalid days', async () => {
  const cases: [string, string, string][] = [
    ['', '', 'startsOn'],
    ['2027-02-30', '', 'startsOn'],
    [inDays(-1), inDays(3), 'startsOn'],
    [inDays(5), inDays(4), 'endsOn'],
    [inDays(5), inDays(5 + 366), 'endsOn'],
    [inDays(5), 'soon', 'endsOn'],
  ];
  for (const [startsOn, endsOn, field] of cases) {
    const { status, body } = await block(startsOn, endsOn);
    assert.equal(status, 400, `${startsOn} to ${endsOn}`);
    assert.deepEqual(Object.keys(body.errors), [field]);
  }
  assert.deepEqual(Object.keys((await block(inDays(5), '', 'x'.repeat(201))).body.errors), ['note']);
  assert.equal(await api.db.$count(daysOff), 0);
});

test('past days off are no longer listed', async () => {
  await api.db.insert(daysOff).values({ startsOn: inDays(-5), endsOn: inDays(-1) });
  assert.deepEqual((await call('GET')).body.daysOff, []);
});
