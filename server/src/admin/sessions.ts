import { createHmac, randomBytes } from 'node:crypto';
import { and, eq, gt, lte } from 'drizzle-orm';
import type { CookieOptions, Request, Response } from 'express';
import type { Database } from '../db/client.ts';
import { sessions } from '../db/schema.ts';

const COOKIE = 'bbq_admin';
const LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/api/admin',
};

const readToken = (req: Request) =>
  /(?:^|;\s*)bbq_admin=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];

export function adminSessions(db: Database, passwordHash: string) {
  // Only a keyed hash is stored, so a leaked database cannot be used to sign in.
  // The key is the password hash: changing the password signs everyone out.
  const idOf = (token: string) => createHmac('sha256', passwordHash).update(token).digest('hex');

  return {
    async start(res: Response) {
      const token = randomBytes(32).toString('base64url');
      const now = new Date();
      await db.delete(sessions).where(lte(sessions.expiresAt, now));
      await db
        .insert(sessions)
        .values({ id: idOf(token), expiresAt: new Date(now.getTime() + LIFETIME_MS) });
      res.cookie(COOKIE, token, { ...cookieOptions, maxAge: LIFETIME_MS });
    },

    async isValid(req: Request) {
      const token = readToken(req);
      if (!token) return false;
      const found = await db.$count(
        sessions,
        and(eq(sessions.id, idOf(token)), gt(sessions.expiresAt, new Date())),
      );
      return found === 1;
    },

    async end(req: Request, res: Response) {
      const token = readToken(req);
      if (token) await db.delete(sessions).where(eq(sessions.id, idOf(token)));
      res.clearCookie(COOKIE, cookieOptions);
    },
  };
}
