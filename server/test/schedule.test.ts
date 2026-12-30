import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { bookings, requests } from '../src/db/schema.ts';
import type { OpenDay } from '../src/schedule/openTimes.ts';
import { startApi, type TestApi } from './api.ts';

type Body = {
  timeZone: string;
  minutes: number;
  windowMinutes: number;
  days: OpenDay[];
  errors?: Record<string, string>;
};

let api: TestApi;

before(async () => {
  api = await startApi('schedule');
});

after(() => api?.close());

beforeEach(() => api.db.execute(sql`truncate requests restart identity cascade`));

async function get(query: string) {
  const res = await fetch(`${api.baseUrl}/api/schedule/open-times?${query}`);
  return { res, body: (await res.json()) as Body };
}

const small = 'bbqSize=small&condition=normal';

test('returns open days for the chosen size and condition', async () => {
  const { res, body } = await get('bbqSize=medium&condition=very_dirty');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(body.timeZone, 'America/Toronto');
  assert.equal(body.minutes, 240);
  assert.equal(body.windowMinutes, 120);
  assert.equal(body.days.length, 61);
  assert.equal(body.days[10]!.times.length, 3);
});

test('pending and confirmed bookings take times away; declined and cancelled do not', async () => {
  const day = (await get(small)).body.days[10]!;
  const startsAt = new Date(day.times[0]!);
  const endsAt = new Date(startsAt.getTime() + 2 * 3_600_000);
  const [request] = await api.db
    .insert(requests)
    .values({ name: 'Private Person', email: 'private@example.com', phone: '514-555-1234' })
    .returning();

  for (const status of ['pending', 'confirmed', 'declined', 'cancelled'] as const) {
    await api.db.delete(bookings);
    await api.db.insert(bookings).values({ requestId: request!.id, startsAt, endsAt, minutes: 120, status });
    const { body } = await get(small);
    const times = body.days.find((d) => d.date === day.date)!.times;
    const holdsSlot = status === 'pending' || status === 'confirmed';
    assert.equal(times.includes(day.times[0]!), !holdsSlot, status);
    assert.equal(times.length, holdsSlot ? 2 : 3, status);
    assert.doesNotMatch(JSON.stringify(body), /private/i);
  }
});

test('each service has its own length, planned long when details are missing', async () => {
  for (const [query, minutes] of [
    ['', 240],
    ['bbqSize=&condition=', 240],
    ['bbqSize=small&condition=', 180],
    ['service=bbq&bbqSize=small&condition=normal', 120],
    ['service=gasket&bbqSize=large', 60],
    ['service=charcoal', 120],
    ['service=outdoor_kitchen', 360],
  ] as const) {
    const { res, body } = await get(query);
    assert.equal(res.status, 200);
    assert.equal(body.minutes, minutes);
    assert.ok(body.days[10]!.times.length > 0);
  }
});

test('refuses an unknown size or condition', async () => {
  const { res, body } = await get('bbqSize=huge&condition=spotless');
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(body.errors!).sort(), ['bbqSize', 'condition']);
  assert.equal((await get('bbqSize=small&bbqSize=large')).res.status, 400);
  assert.equal((await get('service=roofing')).res.status, 400);
});
