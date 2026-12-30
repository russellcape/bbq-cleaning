import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify<string, Buffer, number, ScryptOptions, Buffer>(scrypt);

export const MIN_PASSWORD_LENGTH = 12;
export const MAX_PASSWORD_LENGTH = 200;

const COST = { N: 2 ** 16, r: 8, p: 2 };
const MAX_MEMORY = 128 * 1024 * 1024;

// Stored as scrypt:N:r:p:salt:key. No "$", which Docker Compose would expand in .env.
export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password.normalize('NFKC'), salt, 32, { ...COST, maxmem: MAX_MEMORY });
  const { N, r, p } = COST;
  return ['scrypt', N, r, p, salt.toString('base64url'), key.toString('base64url')].join(':');
}

export async function verifyPassword(password: string, stored: string) {
  const [scheme, N, r, p, salt, key] = stored.split(':');
  if (scheme !== 'scrypt' || !salt || !key) throw new Error('ADMIN_PASSWORD_HASH is not valid.');
  const expected = Buffer.from(key, 'base64url');
  const actual = await derive(
    password.normalize('NFKC'),
    Buffer.from(salt, 'base64url'),
    expected.length,
    { N: Number(N), r: Number(r), p: Number(p), maxmem: MAX_MEMORY },
  );
  return timingSafeEqual(actual, expected);
}
