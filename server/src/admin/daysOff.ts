import { eq } from 'drizzle-orm';
import { Router } from 'express';
import { z } from 'zod';
import type { Database } from '../db/client.ts';
import { bookings, daysOff, requests } from '../db/schema.ts';
import { blankToNull, fieldErrors, optionalText } from '../requests/validation.ts';
import { takeTurn, upcomingDaysOff } from '../schedule/bookings.ts';
import { latestFinish, montrealDate } from '../schedule/openTimes.ts';
import { TIME_ZONE } from '../schedule/rules.ts';

const MAX_DAYS = 366;

const input = z
  .object({
    startsOn: z.iso.date('Choose the first day.'),
    // Left empty for a single day.
    endsOn: z.preprocess(blankToNull, z.iso.date('Choose a valid last day.').nullable()),
    note: optionalText('note', 200),
  })
  .transform((value) => ({ ...value, endsOn: value.endsOn ?? value.startsOn }))
  .superRefine(({ startsOn, endsOn }, ctx) => {
    const issue = (field: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [field], message });
    if (startsOn < montrealDate(new Date()).toString()) {
      issue('startsOn', 'Choose today or a later day.');
    } else if (endsOn < startsOn) {
      issue('endsOn', 'The last day must be on or after the first day.');
    } else if (Temporal.PlainDate.from(startsOn).until(endsOn).days >= MAX_DAYS) {
      issue('endsOn', 'Block one year or less at a time.');
    }
  });

const idParam = z.coerce.number().int().positive().max(2_147_483_647);

export function daysOffRoutes(db: Database) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const now = new Date();
    const [blocked, booked] = await Promise.all([
      upcomingDaysOff(db, now),
      db
        .select({
          id: bookings.id,
          name: requests.name,
          startsAt: bookings.startsAt,
          endsAt: bookings.endsAt,
          minutes: bookings.minutes,
          status: bookings.status,
        })
        .from(bookings)
        .innerJoin(requests, eq(bookings.requestId, requests.id))
        .orderBy(bookings.startsAt),
    ]);
    const active = booked
      .filter(
        (booking) =>
          (booking.status === 'pending' || booking.status === 'confirmed') &&
          latestFinish(booking) > now.getTime(),
      )
      .map(({ endsAt, minutes, ...booking }) => ({
        ...booking,
        date: montrealDate(booking.startsAt).toString(),
      }));

    res.json({
      today: montrealDate(now).toString(),
      timeZone: TIME_ZONE,
      daysOff: blocked.map(({ id, startsOn, endsOn, note }) => ({
        id,
        startsOn,
        endsOn,
        note,
        bookings: active
          .filter(({ date }) => startsOn <= date && date <= endsOn)
          .map(({ date, ...booking }) => booking),
      })),
    });
  });

  router.post('/', async (req, res) => {
    const parsed = input.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ errors: fieldErrors(parsed.error) });
      return;
    }
    // Taking a turn means a customer booking at this moment is either saved
    // first, and shown as a clash, or refused.
    await db.transaction(async (tx) => {
      await takeTurn(tx);
      await tx.insert(daysOff).values(parsed.data);
    });
    res.status(201).json({ ok: true });
  });

  router.delete('/:id', async (req, res) => {
    const id = idParam.safeParse(req.params.id);
    // Already gone is fine: the days are open either way.
    if (id.success) await db.delete(daysOff).where(eq(daysOff.id, id.data));
    res.json({ ok: true });
  });

  return router;
}
