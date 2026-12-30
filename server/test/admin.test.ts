import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { hashPassword, verifyPassword } from '../src/admin/password.ts';
import { adminSessions } from '../src/admin/sessions.ts';
import { sessions } from '../src/db/schema.ts';
import { startApi, type TestApi } from './api.ts';

const PASSWORD = 'charcoal-and-lemon-é';
let api: TestApi;

before(async () => {
  api = await startApi('admin', PASSWORD);
});

after(() => api?.close());

async function call(method: string, path = '/session', options: { cookie?: string; body?: unknown } = {}, base = api.baseUrl) {
  const res = await fetch(`${base}/api/admin${path}`, {
    method,
    headers: {
      ...(options.cookie && { cookie: options.cookie }),
      ...(options.body !== undefined && { 'content-type': 'application/json' }),
    },
    ...(options.body !== undefined && { body: JSON.stringify(options.body) }),
  });
  const setCookie = res.headers.get('set-cookie') ?? '';
  return { res, setCookie, cookie: setCookie.split(';')[0]!, body: (await res.json()) as any };
}

const signIn = () => call('POST', '/session', { body: { password: PASSWORD } });
const isSignedIn = async (cookie: string) =>
  (await call('GET', '/session', { cookie })).body.signedIn as boolean;

test('password hashes are salted, verifiable and safe in .env', async () => {
  const [a, b] = await Promise.all([hashPassword(PASSWORD), hashPassword(PASSWORD)]);
  assert.notEqual(a, b);
  assert.match(a, /^[\w:-]+$/);
  assert.equal(await verifyPassword(PASSWORD, a), true);
  assert.equal(await verifyPassword(`${PASSWORD} `, a), false);
});

test('the right password signs in with a protected cookie', async () => {
  const { res, setCookie, cookie } = await signIn();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=Strict/i);
  assert.match(setCookie, /Path=\/api\/admin/);
  assert.equal(await isSignedIn(cookie), true);

  const rows = JSON.stringify(await api.db.select().from(sessions));
  assert.ok(!rows.includes(cookie.split('=')[1]!), 'the cookie itself must not be stored');
});

test('wrong or odd passwords do not sign in', async () => {
  for (const password of ['wrong-password', '', ['x'], 'x'.repeat(5000)]) {
    const { res, setCookie } = await call('POST', '/session', { body: { password } });
    assert.equal(res.status, 401);
    assert.equal(setCookie, '');
  }
});

test('visitors and made-up cookies see nothing', async () => {
  for (const cookie of ['', 'bbq_admin=short', `bbq_admin=${'A'.repeat(43)}`]) {
    assert.equal(await isSignedIn(cookie), false);
    assert.equal((await call('GET', '/anything', { cookie })).res.status, 401);
  }
});

test('signing out ends that session only', async () => {
  const first = (await signIn()).cookie;
  const second = (await signIn()).cookie;
  await call('DELETE', '/session', { cookie: first });
  assert.equal(await isSignedIn(first), false);
  assert.equal(await isSignedIn(second), true);
});

test('sessions expire, and a new password signs everyone out', async () => {
  const { cookie } = await signIn();
  const changed = adminSessions(api.db, await hashPassword(PASSWORD));
  assert.equal(await changed.isValid({ headers: { cookie } } as any), false);

  await api.db.execute(sql`update sessions set expires_at = now() - interval '1 second'`);
  assert.equal(await isSignedIn(cookie), false);
});

test('five wrong guesses lock sign-in, even when sent at once', async () => {
  const limited = await startApi('admin_limit', PASSWORD);
  try {
    const guess = (password: string) =>
      call('POST', '/session', { body: { password } }, limited.baseUrl);
    for (let i = 0; i < 6; i++) assert.equal((await guess(PASSWORD)).res.status, 200);
    const wrong = await Promise.all(Array.from({ length: 8 }, () => guess('wrong-password')));
    const count = (status: number) => wrong.filter(({ res }) => res.status === status).length;
    assert.deepEqual([count(401), count(429)], [5, 3]);
    const locked = await guess(PASSWORD);
    assert.equal(locked.res.status, 429);
    assert.match(locked.body.errors.password, /15 minutes/);
  } finally {
    await limited.close();
  }
});

test('without a password set, the admin area stays closed', async () => {
  const closed = await startApi('admin_closed');
  try {
    const { res } = await call('POST', '/session', { body: { password: '' } }, closed.baseUrl);
    assert.equal(res.status, 503);
    assert.equal((await call('GET', '/anything', {}, closed.baseUrl)).res.status, 503);
  } finally {
    await closed.close();
  }
});
