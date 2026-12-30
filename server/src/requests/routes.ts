import { Router } from 'express';
import type { Database } from '../db/client.ts';
import { photos, requests } from '../db/schema.ts';
import {
  deletePhotos,
  processPhotos,
  receivePhotos,
  savePhotos,
  UnreadablePhotoError,
  type ProcessedPhoto,
} from './photos.ts';
import { holdTime, TimeNotOpenError } from '../schedule/bookings.ts';
import { cleaningMinutes } from '../schedule/rules.ts';
import { fieldErrors, parseRequest } from './validation.ts';

export function requestRoutes(db: Database, uploadDir: string) {
  const router = Router();

  router.post('/', receivePhotos, async (req, res) => {
    const input = parseRequest(req.body);
    if (!input.success) {
      res.status(400).json({ errors: fieldErrors(input.error) });
      return;
    }

    let processed: ProcessedPhoto[];
    try {
      processed = await processPhotos((req.files as Express.Multer.File[] | undefined) ?? []);
    } catch (err) {
      if (!(err instanceof UnreadablePhotoError)) throw err;
      res.status(400).json({ errors: { photos: err.message } });
      return;
    }

    // Save the request, its photos and its booking together, or not at all.
    const { startsAt, ...details } = input.data;
    try {
      await savePhotos(uploadDir, processed);
      const booking = await db.transaction(async (tx) => {
        const [request] = await tx
          .insert(requests)
          .values(details)
          .returning({ id: requests.id });
        if (processed.length > 0) {
          await tx.insert(photos).values(
            processed.map(({ filename, originalName }) => ({
              requestId: request!.id,
              filename,
              originalName,
            })),
          );
        }
        if (!startsAt || !details.bbqSize || !details.condition) return null;
        const minutes = cleaningMinutes(details.bbqSize, details.condition);
        return holdTime(tx, request!.id, startsAt, minutes);
      });
      res.status(201).json({ ok: true, booking });
    } catch (err) {
      await deletePhotos(uploadDir, processed);
      if (!(err instanceof TimeNotOpenError)) throw err;
      res.status(409).json({
        errors: { startsAt: 'Sorry, that time is no longer open. Please pick another.' },
      });
    }
  });

  return router;
}
