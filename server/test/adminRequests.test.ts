import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { eq, sql } from 'drizzle-orm';
import { bookings, photos, requests } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

const PASSWORD = 'charcoal-and-lemon';
const FILE = '11111111-1111-4111-8111-111111111111.jpg';
let api: TestApi;
let cookie: string;

before(async () => {
  api = await startApi('admin_requests', PASSWORD);
  const res = await fetch(`${api.baseUrl}/api/admin/session`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ password: PASSWORD }),
  });
  cookie = res.headers.get('set-cookie')!.split(';')[0]!;
  await writeFile(join(api.uploadDir, FILE), 'photo-bytes');
});

after(() => api?.close());

beforeEach(async () => {
  await api.db.execute(sql`truncate requests restart identity cascade`);
  const contact = { email: 'a@example.com', phone: '514-555-1234' };
  await api.db.insert(requests).values([
    { ...contact, name: 'Written', message: 'Hello' },
    { ...contact, name: 'Booked', address: '1 rue A', bbqSize: 'small', condition: 'normal' },
  ]);
  await api.db.insert(bookings).values({
    requestId: 2,
    startsAt: new Date('2030-05-01T13:00:00Z'),
    endsAt: new Date('2030-05-01T15:00:00Z'),
    minutes: 180,
  });
  await api.db.insert(photos).values({ requestId: 2, filename: FILE, originalName: 'x.jpg' });
});

const call = (path: string, init: RequestInit = {}, as = cookie) =>
  fetch(`${api.baseUrl}/api/admin${path}`, {
    ...init,
    headers: { cookie: as, 'content-type': 'application/json' },
  });

const setHandled = (id: number | string, body: unknown = { handled: true }) =>
  call(`/requests/${id}/handled`, { method: 'PUT', body: JSON.stringify(body) });

const handledAt = async (id: number) =>
  (await api.db.select().from(requests).where(eq(requests.id, id)))[0]!.handledAt;

test('nothing is available without signing in', async () => {
  for (const [path, method] of [['/requests', 'GET'], ['/photos/1', 'GET'], ['/requests/1/handled', 'PUT']] as const) {
    const body = method === 'PUT' ? { body: '{"handled":true}' } : {};
    const res = await call(path, { method, ...body }, '');
    assert.equal(res.status, 401, path);
    assert.doesNotMatch(await res.text(), /Written|Booked|photo-bytes/);
  }
  assert.equal(await handledAt(1), null);
});

test('lists requests with their booking and photos', async () => {
  const body = (await (await call('/requests')).json()) as any;
  assert.equal(body.timeZone, 'America/Toronto');
  assert.deepEqual(body.requests.map((r: any) => r.name), ['Booked', 'Written']);
  const [booked, written] = body.requests;
  assert.deepEqual(booked.photoIds, [1]);
  assert.deepEqual(booked.booking, {
    id: 1,
    startsAt: '2030-05-01T13:00:00.000Z',
    endsAt: '2030-05-01T15:00:00.000Z',
    minutes: 180,
    status: 'pending',
  });
  assert.deepEqual([written.booking, written.photoIds, written.message], [null, [], 'Hello']);
  assert.ok(!JSON.stringify(body).includes(FILE), 'file names stay on the server');
});

test('serves a photo to the signed-in owner only by its number', async () => {
  const res = await call('/photos/1');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type')!, /image\/jpeg/);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(await res.text(), 'photo-bytes');
  for (const id of ['2', '0', 'abc', FILE, '..%2F..%2Fpackage.json']) {
    assert.equal((await call(`/photos/${id}`)).status, 404, id);
  }
});

test('marks a written request as handled, and back', async () => {
  assert.equal((await setHandled(1)).status, 200);
  assert.ok(await handledAt(1));
  assert.equal((await setHandled(1, { handled: false })).status, 200);
  assert.equal(await handledAt(1), null);
});

test('refuses to mark bookings, unknown requests or bad input', async () => {
  for (const id of [2, 99, 'abc']) assert.equal((await setHandled(id)).status, 404);
  assert.equal((await setHandled(1, { handled: 'yes' })).status, 400);
  assert.equal(await handledAt(2), null);
});
