import { and, desc, eq, notExists } from 'drizzle-orm';
import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import type { Database } from '../db/client.ts';
import { bookings, photos, requests } from '../db/schema.ts';
import { BookingChangeError, changeLength, decide } from '../schedule/bookings.ts';
import { LENGTHS, TIME_ZONE } from '../schedule/rules.ts';

const idParam = z.coerce.number().int().positive().max(2_147_483_647);
const handledInput = z.object({ handled: z.boolean() });
const statusInput = z.object({ status: z.enum(['confirmed', 'declined', 'cancelled']) });
const lengthInput = z.object({ minutes: z.literal(LENGTHS) });

const notFound = (res: Response) =>
  res.status(404).json({ errors: { form: 'We could not find that.' } });

const badRequest = (res: Response) =>
  res.status(400).json({ errors: { form: 'We could not read your request.' } });

// Answers with the outcome of a change to one booking.
async function sendChange(res: Response, change: Promise<boolean>) {
  try {
    if (await change) res.json({ ok: true });
    else notFound(res);
  } catch (err) {
    if (!(err instanceof BookingChangeError)) throw err;
    res.status(409).json({ errors: { form: err.message } });
  }
}

// Customer details: only mount this behind the sign-in check.
export function adminRequestRoutes(db: Database, uploadDir: string) {
  const router = Router();

  router.get('/requests', async (_req, res) => {
    const [requestRows, photoRows, bookingRows] = await Promise.all([
      db.select().from(requests).orderBy(desc(requests.createdAt), desc(requests.id)),
      db.select({ id: photos.id, requestId: photos.requestId }).from(photos).orderBy(photos.id),
      db.select().from(bookings).orderBy(bookings.id),
    ]);
    const photosOf = Map.groupBy(photoRows, (photo) => photo.requestId);
    const bookingOf = new Map(bookingRows.map((booking) => [booking.requestId, booking]));

    res.json({
      timeZone: TIME_ZONE,
      requests: requestRows.map((request) => {
        const booking = bookingOf.get(request.id);
        return {
          ...request,
          photoIds: (photosOf.get(request.id) ?? []).map((photo) => photo.id),
          booking: booking
            ? {
                id: booking.id,
                startsAt: booking.startsAt,
                endsAt: booking.endsAt,
                status: booking.status,
              }
            : null,
        };
      }),
    });
  });

  // For written requests only: bookings are settled by confirming or declining.
  router.put('/requests/:id/handled', async (req: Request, res) => {
    const id = idParam.safeParse(req.params.id);
    const input = handledInput.safeParse(req.body);
    if (!input.success) return void badRequest(res);
    if (!id.success) return void notFound(res);
    const updated = await db
      .update(requests)
      .set({ handledAt: input.data.handled ? new Date() : null })
      .where(
        and(
          eq(requests.id, id.data),
          notExists(db.select().from(bookings).where(eq(bookings.requestId, requests.id))),
        ),
      )
      .returning({ id: requests.id });
    if (updated.length === 0) return void notFound(res);
    res.json({ ok: true });
  });

  router.put('/bookings/:id/status', async (req: Request, res) => {
    const id = idParam.safeParse(req.params.id);
    const input = statusInput.safeParse(req.body);
    if (!input.success) return void badRequest(res);
    if (!id.success) return void notFound(res);
    await sendChange(res, decide(db, id.data, input.data.status));
  });

  router.put('/bookings/:id/length', async (req: Request, res) => {
    const id = idParam.safeParse(req.params.id);
    const input = lengthInput.safeParse(req.body);
    if (!input.success) return void badRequest(res);
    if (!id.success) return void notFound(res);
    await sendChange(res, changeLength(db, id.data, input.data.minutes));
  });

  router.get('/photos/:id', async (req: Request, res, next) => {
    const id = idParam.safeParse(req.params.id);
    if (!id.success) return void notFound(res);
    const [photo] = await db
      .select({ filename: photos.filename })
      .from(photos)
      .where(eq(photos.id, id.data));
    if (!photo) return void notFound(res);
    res.set('X-Content-Type-Options', 'nosniff');
    res.sendFile(photo.filename, { root: uploadDir }, (err) => {
      if (err && !res.headersSent) next(err);
    });
  });

  return router;
}
