import { and, gt, inArray } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Database } from '../db/client.ts';
import { bbqCondition, bbqSize, bookings } from '../db/schema.ts';
import { fieldErrors } from '../requests/validation.ts';
import { openTimes } from './openTimes.ts';
import { cleaningMinutes, TIME_ZONE } from './rules.ts';

const query = z.object({
  bbqSize: z.enum(bbqSize.enumValues, { error: 'Choose your BBQ size.' }),
  condition: z.enum(bbqCondition.enumValues, { error: 'Choose the condition of your BBQ.' }),
});

export function scheduleRoutes(db: Database) {
  const router = Router();

  // Sends open times only, never who booked the others.
  router.get('/open-times', async (req, res) => {
    const input = query.safeParse(req.query);
    if (!input.success) {
      res.status(400).json({ errors: fieldErrors(input.error) });
      return;
    }
    const now = new Date();
    const minutes = cleaningMinutes(input.data.bbqSize, input.data.condition);
    const busy = await db
      .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
      .from(bookings)
      .where(and(inArray(bookings.status, ['pending', 'confirmed']), gt(bookings.endsAt, now)));

    res.set('Cache-Control', 'no-store');
    res.json({ timeZone: TIME_ZONE, minutes, days: openTimes(now, minutes, busy) });
  });

  return router;
}
