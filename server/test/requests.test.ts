import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { requests } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

let api: TestApi;

before(async () => {
  api = await startApi('requests');
});

after(() => api?.close());

beforeEach(() => api.db.execute(sql`truncate requests restart identity cascade`));

const valid = {
  name: 'Alex Tremblay',
  email: 'alex@example.com',
  phone: '514-555-1234',
  message: 'My grill needs a deep clean.',
};

async function send(body: unknown) {
  const res = await fetch(api.requestsUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as { errors?: Record<string, string> } };
}

const saved = () => api.db.select().from(requests);

test('saves a request with only the required fields', async () => {
  const res = await send({ ...valid, address: '', bbqSize: '', condition: '  ' });
  assert.equal(res.status, 201);
  const [row, ...others] = await saved();
  assert.equal(others.length, 0);
  assert.partialDeepStrictEqual(row, { ...valid, address: null, bbqSize: null, condition: null });
});

test('saves every field, trimmed, with a tidy phone number', async () => {
  const res = await send({
    name: '  Zoé Côté ',
    email: ' zoe@example.com ',
    phone: '+1 (514) 555.1234',
    message: ' Très sale 🔥\nMerci! ',
    address: ' 123 rue Example ',
    bbqSize: 'large',
    condition: 'very_dirty',
  });
  assert.equal(res.status, 201);
  assert.partialDeepStrictEqual((await saved())[0], {
    name: 'Zoé Côté',
    email: 'zoe@example.com',
    phone: '514-555-1234',
    message: 'Très sale 🔥\nMerci!',
    address: '123 rue Example',
    bbqSize: 'large',
    condition: 'very_dirty',
  });
});

test('reports every missing required field at once', async () => {
  for (const body of [{}, { name: ' ', email: '', phone: '', message: '\n' }]) {
    const res = await send(body);
    assert.equal(res.status, 400);
    assert.deepEqual(res.body.errors, {
      name: 'Enter your name.',
      email: 'Enter your email address.',
      phone: 'Enter your phone number.',
      message: 'Enter your message.',
    });
  }
  assert.equal((await saved()).length, 0);
});

test('rejects invalid values and names the field', async () => {
  const cases: [string, unknown][] = [
    ['email', 'not-an-email'],
    ['phone', '555-1234'],
    ['phone', 'call me maybe'],
    ['name', 'x'.repeat(101)],
    ['name', 42],
    ['message', 'x'.repeat(2001)],
    ['address', 'x'.repeat(201)],
    ['bbqSize', 'gigantic'],
    ['condition', 'spotless'],
  ];
  for (const [field, value] of cases) {
    const res = await send({ ...valid, [field]: value });
    assert.equal(res.status, 400, field);
    assert.deepEqual(Object.keys(res.body.errors ?? {}), [field]);
  }
  assert.equal((await saved()).length, 0);
});

test('ignores fields a customer should not set', async () => {
  const res = await send({ ...valid, id: 999, createdAt: '2000-01-01' });
  assert.equal(res.status, 201);
  const [row] = await saved();
  assert.equal(row!.id, 1);
  assert.ok(row!.createdAt.getFullYear() > 2000);
});

test('stores code-like text as plain text', async () => {
  const message = `'); drop table requests; -- <script>alert(1)</script>`;
  assert.equal((await send({ ...valid, message })).status, 201);
  assert.equal((await saved())[0]!.message, message);
});

test('refuses unreadable, non-object and oversized bodies', async () => {
  assert.equal((await send('{oops')).status, 400);
  assert.equal((await send([])).status, 400);
  const big = await send({ ...valid, message: 'x'.repeat(30_000) });
  assert.equal(big.status, 413);
  assert.deepEqual(big.body, { errors: { form: 'Your request is too large.' } });
  assert.equal((await saved()).length, 0);
});
