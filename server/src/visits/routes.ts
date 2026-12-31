import { sql } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import { LANGUAGES } from '../../../shared/language.ts';
import { VISIT_STEPS } from '../../../shared/visits.ts';
import type { Database } from '../db/client.ts';
import { visits } from '../db/schema.ts';

const input = z.object({
  id: z.uuid(),
  language: z.enum(LANGUAGES),
  step: z.enum(VISIT_STEPS),
  // Not worth losing the visit over.
  source: z
    .string()
    .max(100)
    .regex(/^[a-z0-9.-]+$/)
    .nullable()
    .catch(null),
});

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview/i;
const MOBILE = /mobi|android|iphone|ipad/i;

export function visitRoutes(db: Database) {
  const router = Router();

  // Pages report when they open, at each step, and regularly while they are on screen.
  router.post('/', async (req, res) => {
    const parsed = input.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ errors: { form: 'We could not read that visit.' } });
      return;
    }
    const browser = req.get('user-agent') ?? '';
    if (!BOTS.test(browser)) {
      await db
        .insert(visits)
        .values({ ...parsed.data, device: MOBILE.test(browser) ? 'mobile' : 'computer' })
        .onConflictDoUpdate({
          target: visits.id,
          set: {
            language: parsed.data.language,
            // Reports can arrive out of order, and reloading the page starts over.
            step: sql`greatest(${visits.step}, excluded.step)`,
            lastSeenAt: sql`now()`,
          },
        });
    }
    res.status(204).end();
  });

  return router;
}
