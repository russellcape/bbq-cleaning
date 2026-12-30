import assert from 'node:assert/strict';
import { readdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import sharp from 'sharp';
import { photos, requests } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

let api: TestApi;

before(async () => {
  api = await startApi('photos');
});

after(() => api?.close());

beforeEach(async () => {
  await api.db.execute(sql`truncate requests restart identity cascade`);
  for (const file of await readdir(api.uploadDir)) await rm(join(api.uploadDir, file));
});

const image = (width = 60, height = 40) =>
  sharp({ create: { width, height, channels: 3, background: '#884422' } });

type Photo = { data: Buffer; name?: string; type?: string };

async function send(files: Photo[], fields: Record<string, string> = {}) {
  const form = new FormData();
  const values = {
    name: 'Alex',
    email: 'alex@example.com',
    phone: '514-555-1234',
    message: 'Please clean my grill.',
    ...fields,
  };
  for (const [name, value] of Object.entries(values)) form.append(name, value);
  for (const { data, name = 'bbq.jpg', type = 'image/jpeg' } of files) {
    form.append('photos', new Blob([new Uint8Array(data)], { type }), name);
  }
  const res = await fetch(api.requestsUrl, { method: 'POST', body: form });
  return { status: res.status, body: (await res.json()) as { errors?: Record<string, string> } };
}

async function assertNothingSaved() {
  assert.equal(await api.db.$count(requests), 0);
  assert.equal(await api.db.$count(photos), 0);
  assert.deepEqual(await readdir(api.uploadDir), []);
}

test('saves a form without photos', async () => {
  assert.equal((await send([])).status, 201);
  assert.equal(await api.db.$count(requests), 1);
  assert.equal(await api.db.$count(photos), 0);
});

test('saves JPEG, PNG and WebP photos as JPEG files with random names', async () => {
  const res = await send([
    { data: await image().jpeg().toBuffer(), name: 'été.jpg' },
    { data: await image().png().toBuffer(), name: '../../escape.png', type: 'image/png' },
    { data: await image().webp().toBuffer(), name: 'c.webp', type: 'image/webp' },
  ]);
  assert.equal(res.status, 201);
  const rows = await api.db.select().from(photos).orderBy(photos.id);
  assert.equal(rows.length, 3);
  assert.equal(rows[0]!.originalName, 'été.jpg');
  assert.deepEqual((await readdir(api.uploadDir)).sort(), rows.map((r) => r.filename).sort());
  for (const row of rows) {
    assert.equal(row.requestId, 1);
    assert.match(row.filename, /^[0-9a-f-]{36}\.jpg$/);
    const saved = await sharp(await readFile(join(api.uploadDir, row.filename))).metadata();
    assert.equal(saved.format, 'jpeg');
  }
});

test('removes location data, turns the photo upright and shrinks it', async () => {
  const data = await image(3000, 1500)
    .withMetadata({ orientation: 6 })
    .withExifMerge({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '45/1 30/1 0/1' } })
    .jpeg()
    .toBuffer();
  const before = await sharp(data).metadata();
  assert.ok(before.exif, 'the test photo should start with hidden data');
  assert.equal(before.orientation, 6);

  assert.equal((await send([{ data }])).status, 201);
  const [file] = await readdir(api.uploadDir);
  const saved = await sharp(await readFile(join(api.uploadDir, file!))).metadata();
  assert.deepEqual([saved.width, saved.height], [1000, 2000]);
  assert.equal(saved.exif, undefined);
  assert.equal(saved.orientation, undefined);
});

test('refuses files that are not real photos', async () => {
  const jpeg = await image(400, 400).jpeg().toBuffer();
  const fakes: Buffer[] = [
    Buffer.from('<script>alert(1)</script>'),
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'),
    await image().gif().toBuffer(),
    jpeg.subarray(0, 100),
    Buffer.alloc(0),
  ];
  for (const data of fakes) {
    const res = await send([{ data: jpeg }, { data, name: 'fake.jpg' }]);
    assert.equal(res.status, 400);
    assert.match(res.body.errors?.photos ?? '', /fake\.jpg/);
  }
  await assertNothingSaved();
});

test('refuses more than 5 photos, or one over 10 MB', async () => {
  const data = await image().jpeg().toBuffer();
  const tooMany = await send(Array.from({ length: 6 }, () => ({ data })));
  assert.equal(tooMany.status, 400);
  assert.match(tooMany.body.errors?.photos ?? '', /up to 5/);

  const tooBig = await send([{ data: Buffer.alloc(10 * 1024 * 1024 + 1) }]);
  assert.equal(tooBig.status, 400);
  assert.match(tooBig.body.errors?.photos ?? '', /10 MB/);
  await assertNothingSaved();
});

test('saves no photos when a field is invalid', async () => {
  const res = await send([{ data: await image().jpeg().toBuffer() }], { email: 'nope' });
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.errors ?? {}), ['email']);
  await assertNothingSaved();
});

test('cleans up photo files when the database refuses the request', async (t) => {
  t.mock.method(console, 'error', () => {});
  await api.db.execute(sql`alter table photos add constraint refuse_all check (false) not valid`);
  try {
    const res = await send([{ data: await image().jpeg().toBuffer() }]);
    assert.equal(res.status, 500);
    assert.doesNotMatch(JSON.stringify(res.body), /refuse_all|insert/i);
    await assertNothingSaved();
  } finally {
    await api.db.execute(sql`alter table photos drop constraint refuse_all`);
  }
});
