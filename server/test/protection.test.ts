import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { requests } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

let api: TestApi;
let site: string;

before(async () => {
  site = await mkdtemp(join(tmpdir(), 'bbq-site-'));
  await mkdir(join(site, 'assets'));
  await writeFile(join(site, 'index.html'), '<h1>Home</h1>');
  await writeFile(join(site, 'assets', 'app-123.js'), '1');
  api = await startApi('protection', undefined, undefined, {
    requestsPerHour: 2,
    proxies: 1,
    clientDir: site,
  });
});

after(async () => {
  await api?.close();
  await rm(site, { recursive: true });
});

beforeEach(() => api.db.execute(sql`truncate requests restart identity cascade`));

// Each visitor has their own address, as reported by the proxy.
async function send(visitor: string, fields: object = {}, headers: object = {}) {
  const res = await fetch(api.requestsUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-forwarded-for': visitor, ...headers },
    body: JSON.stringify({
      name: 'Alex',
      email: 'alex@example.com',
      phone: '514-555-1234',
      message: 'Hello',
      ...fields,
    }),
  });
  const body = (await res.json()) as { errors?: { form?: string } };
  return { status: res.status, message: body.errors?.form ?? '' };
}

test('limits requests per visitor, without counting mistakes', async () => {
  for (let i = 0; i < 4; i++) assert.equal((await send('10.0.0.1', { email: 'x' })).status, 400);
  assert.equal((await send('10.0.0.1')).status, 201);
  assert.equal((await send('10.0.0.1')).status, 201);
  const refused = await send('10.0.0.1');
  assert.equal(refused.status, 429);
  assert.match(refused.message, /call us at/);
  assert.equal((await send('10.0.0.2')).status, 201, 'other visitors are not affected');
  assert.equal(await api.db.$count(requests), 3);
});

test('limits endless failed tries too', async () => {
  const statuses = [];
  for (let i = 0; i < 13; i++) statuses.push((await send('10.0.0.3', { email: 'x' })).status);
  assert.deepEqual(statuses, [...Array(12).fill(400), 429]);
});

test('visitors cannot dodge the limit by inventing an address', async () => {
  const statuses = [];
  for (let i = 0; i < 3; i++) statuses.push((await send(`1.2.3.${i}, 10.0.0.4`)).status);
  assert.deepEqual(statuses, [201, 201, 429]);
});

test('the hidden field catches spam programs', async () => {
  assert.equal((await send('10.0.0.5', { website: 'https://spam.example' })).status, 400);
  assert.equal(await api.db.$count(requests), 0);
  assert.equal((await send('10.0.0.5', { website: '' })).status, 201);
});

test('null characters are removed', async () => {
  assert.equal((await send('10.0.0.6', { name: 'A\0lex', message: '\0' })).status, 400);
  assert.equal((await send('10.0.0.6', { name: 'A\0lex', address: '1\0 rue' })).status, 201);
  const [row] = await api.db.select().from(requests);
  assert.deepEqual([row!.name, row!.address], ['Alex', '1 rue']);
});

test('customer details never reach the error log', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  await api.db.execute(sql`alter table requests add constraint refuse check (false) not valid`);
  try {
    assert.equal((await send('10.0.0.7', { name: 'Private Person' })).status, 500);
  } finally {
    await api.db.execute(sql`alter table requests drop constraint refuse`);
  }
  const logged = JSON.stringify(log.mock.calls.map((call) => call.arguments));
  assert.match(logged, /refuse/, 'the cause is still logged');
  assert.doesNotMatch(logged, /Private Person|alex@example|514-555/);
});

test('pages and data carry protective headers', async () => {
  for (const path of ['/', '/admin', '/api/health']) {
    const { headers, status } = await fetch(api.baseUrl + path);
    assert.equal(status, 200, path);
    assert.match(headers.get('content-security-policy')!, /default-src 'self';.*frame-ancestors 'none'/);
    assert.match(
      headers.get('content-security-policy')!,
      /frame-src https:\/\/www\.google\.com https:\/\/maps\.google\.com;/,
    );
    assert.equal(headers.get('x-frame-options'), 'DENY');
    assert.equal(headers.get('x-content-type-options'), 'nosniff');
    assert.equal(headers.get('x-powered-by'), null);
  }
});

test('serves the site, and only the site', async () => {
  const get = (path: string) => fetch(api.baseUrl + path);
  assert.match(await (await get('/admin')).text(), /Home/);
  assert.equal((await get('/admin')).headers.get('x-robots-tag'), 'noindex');
  assert.match((await get('/assets/app-123.js')).headers.get('cache-control')!, /immutable/);
  for (const path of ['/nope', '/.env', '/..%2f..%2fpackage.json', '/uploads/', '/api/nope']) {
    assert.equal((await get(path)).status, 404, path);
  }
});
