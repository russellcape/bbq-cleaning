import { sql } from 'drizzle-orm';
import express, { type ErrorRequestHandler } from 'express';
import { adminRoutes } from './admin/routes.ts';
import type { Database } from './db/client.ts';
import type { MailSettings } from './email/messages.ts';
import { requestRoutes } from './requests/routes.ts';
import { scheduleRoutes } from './schedule/routes.ts';

// Never send internal error details to the browser.
const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) console.error(err);
  const message =
    status === 413
      ? 'Your request is too large.'
      : status < 500
        ? 'We could not read your request.'
        : 'Something went wrong on our side. Please try again.';
  res.status(status).json({ errors: { form: message } });
};

type Options = {
  db: Database;
  uploadDir: string;
  adminPasswordHash?: string | undefined;
  mail?: MailSettings | null; // no emails are queued without it
};

export function createApp({ db, uploadDir, adminPasswordHash, mail = null }: Options) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await db.execute(sql`select 1`);
      res.json({ ok: true });
    } catch (err) {
      console.error('Health check failed:', err);
      res.status(503).json({ ok: false });
    }
  });

  app.use('/api/requests', requestRoutes(db, uploadDir, mail));
  app.use('/api/schedule', scheduleRoutes(db));
  app.use('/api/admin', adminRoutes(db, uploadDir, adminPasswordHash, mail));
  app.use(handleError);

  return app;
}
