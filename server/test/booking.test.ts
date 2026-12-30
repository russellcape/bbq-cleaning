import assert from 'node:assert/strict';
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import sharp from 'sharp';
import { bookings, photos, requests } from '../src/db/schema.ts';
import { openTimes } from '../src/schedule/openTimes.ts';
import { startApi, type TestApi } from './api.ts';

let api: TestApi;
let day: string; // a fully open day, 10 days from now
let photo: Blob;

before(async () => {
  api = await startApi('booking');
  day = openTimes(new Date(), 120, [])[10]!.date;
  const data = await sharp({ create: { width: 9, height: 9, channels: 3, background: 'red' } })
    .jpeg()
    .toBuffer();
  photo = new Blob([new Uint8Array(data)], { type: 'image/jpeg' });
});

after(() => api?.close());

beforeEach(async () => {
  await api.db.execute(sql`truncate requests restart identity cascade`);
  for (const file of await readdir(api.uploadDir)) await rm(join(api.uploadDir, file));
});

const at = (time: string, date = day) =>
  Temporal.PlainDateTime.from(`${date}T${time}`)
    .toZonedDateTime('America/Toronto')
    .toString({ timeZoneName: 'never' });

type Body = {
  errors?: Record<string, string>;
  booking?: { startsAt: string; minutes: number; windowMinutes: number; timeZone: string } | null;
};

async function send(fields: Record<string, string>, withPhoto = false) {
  const form = new FormData();
  const values = {
    name: 'Alex',
    email: 'alex@example.com',
    phone: '514-555-1234',
    address: '123 rue Example',
    bbqSize: 'small',
    condition: 'normal',
    ...fields,
  };
  for (const [name, value] of Object.entries(values)) form.append(name, value);
  if (withPhoto) form.append('photos', photo, 'bbq.jpg');
  const res = await fetch(api.requestsUrl, { method: 'POST', body: form });
  return { status: res.status, body: (await res.json()) as Body };
}

async function assertSaved(count: number) {
  assert.equal(await api.db.$count(requests), count);
  assert.equal(await api.db.$count(bookings), count);
}

test('holds the chosen time as pending, together with the request and photo', async () => {
  const res = await send({ startsAt: at('11:00'), bbqSize: 'medium' }, true);
  assert.equal(res.status, 201);
  assert.equal(new Date(res.body.booking!.startsAt).getTime(), new Date(at('11:00')).getTime());
  assert.equal(res.body.booking!.startsAt.slice(0, 16), `${day}T11:00`);
  assert.equal(res.body.booking!.minutes, 180);
  assert.equal(res.body.booking!.windowMinutes, 120);

  const [booking] = await api.db.select().from(bookings);
  assert.equal(booking!.requestId, 1);
  assert.equal(booking!.status, 'pending');
  assert.equal(booking!.endsAt.getTime(), new Date(at('13:00')).getTime());
  assert.equal(booking!.minutes, 180);
  assert.equal(await api.db.$count(photos), 1);
  const [request] = await api.db.select().from(requests);
  assert.equal(request!.message, null);
});

test('a written request without a time makes no booking', async () => {
  const res = await send({ message: 'Hello', startsAt: '' });
  assert.equal(res.status, 201);
  assert.equal(res.body.booking, null);
  assert.equal(await api.db.$count(bookings), 0);
});

test('without a size and condition, a booking needs a message and holds 4 hours', async () => {
  const other = { startsAt: at('11:00'), bbqSize: '', condition: '' };
  const refused = await send({ ...other, address: '' });
  assert.equal(refused.status, 400);
  assert.deepEqual(Object.keys(refused.body.errors!).sort(), ['address', 'message']);
  assert.equal((await send({ ...other, bbqSize: 'small' })).status, 400);
  await assertSaved(0);

  const res = await send({ ...other, message: 'Replace the gasket on my charcoal BBQ' });
  assert.equal(res.status, 201);
  assert.equal(res.body.booking!.minutes, 240);
  await assertSaved(1);
});

test('other services hold their own length and drop the BBQ details', async () => {
  const gasket = await send({ service: 'gasket', startsAt: at('08:00'), bbqSize: 'large' });
  assert.equal(gasket.status, 201);
  assert.equal(gasket.body.booking!.minutes, 60);
  const [saved] = await api.db.select().from(requests);
  assert.deepEqual([saved!.service, saved!.bbqSize, saved!.condition], ['gasket', null, null]);

  const kitchen = { service: 'outdoor_kitchen', startsAt: at('11:00') };
  assert.deepEqual(Object.keys((await send(kitchen)).body.errors!), ['message']);
  const booked = await send({ ...kitchen, message: 'Two grills and a sink' });
  assert.equal(booked.body.booking!.minutes, 360);
  assert.equal((await send({ service: 'roofing', startsAt: at('18:00') })).status, 400);
  await assertSaved(2);
});

test('refuses times that were never offered', async () => {
  const far = Temporal.PlainDate.from(day).add({ days: 60 }).toString();
  const times = [at('07:00'), at('08:30'), at('17:00'), at('11:00', '2020-06-01'), at('11:00', far)];
  for (const startsAt of times) {
    const res = await send({ startsAt }, true);
    assert.equal(res.status, 409, startsAt);
    assert.deepEqual(Object.keys(res.body.errors!), ['startsAt']);
  }
  for (const startsAt of ['tomorrow', `${day}T10:00`]) {
    assert.equal((await send({ startsAt })).status, 400, startsAt);
  }
  await assertSaved(0);
  assert.deepEqual(await readdir(api.uploadDir), []);
});

test('closes the windows a long job would make us late for', async () => {
  const large = { bbqSize: 'large' };
  assert.equal((await send({ ...large, startsAt: at('08:00') })).status, 201);
  assert.equal((await send({ ...large, startsAt: at('08:00') })).status, 409);
  assert.equal((await send({ ...large, startsAt: at('11:00') })).status, 201);
  assert.equal((await send({ startsAt: at('14:00') })).status, 409);
  await assertSaved(2);
});

test('a declined booking can be booked again', async () => {
  await send({ startsAt: at('08:00') });
  await api.db.update(bookings).set({ status: 'declined' });
  assert.equal((await send({ startsAt: at('08:00') })).status, 201);
});

test('only one of many customers booking at once gets the time', async () => {
  // Two outdoor kitchens never fit in one day, even in different windows.
  const starts = ['08:00', '11:00', '08:00', '11:00', '08:00', '11:00', '08:00', '11:00'];
  const kitchen = { service: 'outdoor_kitchen', message: 'Two grills' };
  const results = await Promise.all(
    starts.map((time) => send({ ...kitchen, startsAt: at(time) }, true)),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, ...Array(7).fill(409)]);
  await assertSaved(1);
  assert.equal(await api.db.$count(photos), 1);
  assert.equal((await readdir(api.uploadDir)).length, 1);
});
