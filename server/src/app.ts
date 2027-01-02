import { sql } from 'drizzle-orm';
import express, { type ErrorRequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { adminRoutes } from './admin/routes.ts';
import type { Database } from './db/client.ts';
import type { MailSettings } from './email/messages.ts';
import { logError } from './logError.ts';
import { requestRoutes } from './requests/routes.ts';
import { languageOf, requestText } from './requests/text.ts';
import { scheduleRoutes } from './schedule/routes.ts';
import { visitRoutes } from './visits/routes.ts';
import { website } from './website.ts';

// Never send internal error details to the browser.
const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status >= 400 && err.status < 500 ? err.status : 500;
  if (status === 500) logError('Request failed:', err);
  const text = requestText[languageOf(res)];
  const message =
    status === 413
      ? text.tooLarge
      : status < 500
        ? text.unreadable
        : text.failed;
  res.status(status).json({ errors: { form: message } });
};

type Options = {
  db: Database;
  uploadDir: string;
  adminPasswordHash?: string | undefined;
  mail?: MailSettings | null; // no emails are queued without it
  requestsPerHour?: number; // from one visitor
  clientDir?: string | undefined; // the built site, when this server also serves the pages
  // How many proxies the host puts in front of the server. If this is wrong,
  // all visitors look like one, or can pretend to be someone else.
  proxies?: number;
};

// Pages may only load the site's own files, apart from the map of a customer's
// address on the admin page. Other sites cannot embed them.
const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      imgSrc: ["'self'", 'blob:', 'data:'], // blob: shows photo previews
      frameSrc: ['https://www.google.com', 'https://maps.google.com'],
      objectSrc: ["'none'"],
      baseUri: ["'none'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  xFrameOptions: { action: 'deny' },
});

export function createApp({
  db,
  uploadDir,
  adminPasswordHash,
  mail = null,
  requestsPerHour = 5,
  clientDir,
  proxies = 0,
}: Options) {
  const app = express();
  app.set('trust proxy', proxies);
  app.use(securityHeaders);
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await db.execute(sql`select 1`);
      res.json({ ok: true });
    } catch (err) {
      logError('Health check failed:', err);
      res.status(503).json({ ok: false });
    }
  });

  app.use('/api/requests', requestRoutes(db, uploadDir, mail, requestsPerHour));
  app.use(
    '/api/schedule',
    rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }),
    scheduleRoutes(db),
  );
  app.use(
    '/api/visits',
    rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }),
    visitRoutes(db),
  );
  app.use('/api/admin', adminRoutes(db, uploadDir, adminPasswordHash, mail));
  app.use('/api', (_req, res) => {
    res.status(404).json({ errors: { form: 'We could not find that.' } });
  });
  if (clientDir) app.use(website(clientDir));
  app.use(handleError);

  return app;
}
