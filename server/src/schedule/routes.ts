import { Router } from 'express';
import type { Database } from '../db/client.ts';
import { fieldErrors, parseJob } from '../requests/validation.ts';
import { upcomingBookings, upcomingDaysOff } from './bookings.ts';
import { openTimes } from './openTimes.ts';
import { jobMinutes, rules, TIME_ZONE } from './rules.ts';

export function scheduleRoutes(db: Database) {
  const router = Router();

  // Sends open times only, never who booked the others.
  router.get('/open-times', async (req, res) => {
    const input = parseJob(req.query);
    if (!input.success) {
      res.status(400).json({ errors: fieldErrors(input.error) });
      return;
    }
    const now = new Date();
    const minutes = jobMinutes(input.data);
    const [booked, daysOff] = await Promise.all([
      upcomingBookings(db, now),
      upcomingDaysOff(db, now),
    ]);

    res.set('Cache-Control', 'no-store');
    res.json({
      timeZone: TIME_ZONE,
      minutes,
      windowMinutes: rules.windowMinutes,
      days: openTimes(now, minutes, booked, daysOff),
    });
  });

  return router;
}
