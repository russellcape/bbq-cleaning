import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { business } from '../../../shared/business.ts';

const HOUR = 60 * 60 * 1000;

const limiter = (limit: number, skipFailedRequests: boolean) =>
  rateLimit({
    windowMs: HOUR,
    limit,
    skipFailedRequests,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      errors: {
        form: `You have sent several requests already. Please call us at ${business.phone}.`,
      },
    },
  });

// Per visitor. Mistakes in the form do not count towards the hourly limit, but
// there is a higher limit on tries, since checking photos is a lot of work.
export const limitRequests = (perHour: number): RequestHandler[] => [
  limiter(perHour * 6, false),
  limiter(perHour, true),
];

// People never see this field, but many spam programs fill in everything.
export const refuseBots: RequestHandler = (req, res, next) => {
  const trap: unknown = req.body?.website;
  if (!trap) return next();
  res.status(400).json({
    errors: { form: `We could not accept this request. Please call us at ${business.phone}.` },
  });
};
