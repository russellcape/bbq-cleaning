import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { visits } from '../src/db/schema.ts';
import { montrealDate } from '../src/schedule/openTimes.ts';
import { startApi, type TestApi } from './api.ts';

const PASSWORD = 'charcoal-and-lemon';
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) Mobile/15E148';
let api: TestApi;
let cookie: string;

before(async () => {
  api = await startApi('visits', PASSWORD);
  const res = await fetch(`${api.baseUrl}/api/admin/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0]!;
});

after(() => api?.close());

beforeEach(() => api.db.execute(sql`truncate visits`));

async function report(fields: object = {}, browser = 'Mozilla/5.0 (X11; Linux x86_64) Firefox/140.0') {
  const res = await fetch(`${api.baseUrl}/api/visits`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'user-agent': browser },
    body: JSON.stringify({ id: randomUUID(), language: 'en', step: 'visited', source: null, ...fields }),
  });
  return res.status;
}

async function stats() {
  const res = await fetch(`${api.baseUrl}/api/admin/visits`, { headers: { cookie } });
  assert.equal(res.status, 200);
  return (await res.json()) as any;
}

test('only the owner sees the numbers', async () => {
  assert.equal((await fetch(`${api.baseUrl}/api/admin/visits`)).status, 401);
});

test('starts at zero', async () => {
  const body = await stats();
  assert.equal(body.now, 0);
  assert.equal(body.days.length, 30);
  assert.equal(body.days.at(-1).date, montrealDate(new Date()).toString());
  assert.deepEqual(body.steps, { visited: 0, form_seen: 0, form_started: 0, sent: 0 });
  assert.equal(body.typicalSeconds, null);
  assert.deepEqual(body.sources, []);
});

test('one visit counts once and keeps its furthest step', async () => {
  const id = randomUUID();
  for (const step of ['visited', 'form_started', 'visited']) {
    assert.equal(await report({ id, step }), 204);
  }
  await report({ language: 'fr', source: 'google.com' }, PHONE);
  const body = await stats();
  assert.equal(body.now, 2);
  assert.equal(body.days.at(-1).visits, 2);
  assert.deepEqual(body.steps, { visited: 2, form_seen: 1, form_started: 1, sent: 0 });
  assert.deepEqual(body.devices, { mobile: 1, computer: 1 });
  assert.deepEqual(body.languages, { en: 1, fr: 1 });
  assert.deepEqual(new Set(body.sources.map((s: any) => s.name)), new Set([null, 'google.com']));
});

test('groups visits by Montreal day and leaves out old ones', async () => {
  const today = montrealDate(new Date());
  const visitAt = (daysAgo: number, time: string, seconds: number) => {
    const start = today
      .subtract({ days: daysAgo })
      .toZonedDateTime({ timeZone: 'America/Toronto', plainTime: time }).epochMilliseconds;
    return {
      id: randomUUID(),
      language: 'en' as const,
      device: 'computer' as const,
      createdAt: new Date(start),
      lastSeenAt: new Date(start + seconds * 1000),
    };
  };
  await api.db.insert(visits).values([
    visitAt(3, '00:01', 10),
    visitAt(3, '23:50', 30), // already the next day in UTC
    visitAt(29, '00:00', 5000),
    visitAt(30, '23:59', 60),
  ]);
  const body = await stats();
  const counted = body.days.filter((day: any) => day.visits > 0);
  assert.deepEqual(counted, [
    { date: today.subtract({ days: 29 }).toString(), visits: 1 },
    { date: today.subtract({ days: 3 }).toString(), visits: 2 },
  ]);
  assert.equal(body.now, 0);
  assert.equal(body.typicalSeconds, 30);
});

test('ignores bots, and refuses nonsense', async () => {
  assert.equal(await report({}, 'Mozilla/5.0 (compatible; Googlebot/2.1)'), 204);
  assert.equal(await report({ id: 'x' }), 400);
  assert.equal(await report({ step: 'won' }), 400);
  assert.equal(await api.db.$count(visits), 0);
  assert.equal(await report({ source: '<b>spam</b>' }), 204);
  assert.equal((await api.db.select().from(visits))[0]!.source, null);
});
