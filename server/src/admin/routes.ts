import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Database } from '../db/client.ts';
import type { MailSettings } from '../email/messages.ts';
import { daysOffRoutes } from './daysOff.ts';
import { MAX_PASSWORD_LENGTH, verifyPassword } from './password.ts';
import { adminRequestRoutes } from './requests.ts';
import { adminSessions } from './sessions.ts';
import { visitStatsRoutes } from './visits.ts';

// Wrong guesses only: signing in correctly does not use up an attempt.
const limitGuesses = () =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { errors: { password: 'Too many wrong passwords. Try again in 15 minutes.' } },
  });

export function adminRoutes(
  db: Database,
  uploadDir: string,
  passwordHash: string | undefined,
  mail: MailSettings | null,
) {
  const router = Router();

  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  if (!passwordHash) {
    router.use((_req, res) => {
      res.status(503).json({
        errors: { form: 'No admin password is set. Run "npm run admin:password", then restart.' },
      });
    });
    return router;
  }

  const sessions = adminSessions(db, passwordHash);

  router.get('/session', async (req, res) => {
    res.json({ signedIn: await sessions.isValid(req) });
  });

  router.post('/session', limitGuesses(), async (req, res) => {
    const password: unknown = req.body?.password;
    const correct =
      typeof password === 'string' &&
      password.length > 0 &&
      password.length <= MAX_PASSWORD_LENGTH &&
      (await verifyPassword(password, passwordHash));
    if (!correct) {
      res.status(401).json({ errors: { password: 'That password is not right.' } });
      return;
    }
    await sessions.start(res);
    res.json({ signedIn: true });
  });

  router.delete('/session', async (req, res) => {
    await sessions.end(req, res);
    res.json({ signedIn: false });
  });

  // Everything added below this line needs a signed-in admin.
  router.use(async (req, res, next) => {
    if (await sessions.isValid(req)) next();
    else res.status(401).json({ errors: { form: 'Please sign in again.' } });
  });
  router.use(adminRequestRoutes(db, uploadDir, mail));
  router.use('/days-off', daysOffRoutes(db));
  router.use('/visits', visitStatsRoutes(db));

  return router;
}
