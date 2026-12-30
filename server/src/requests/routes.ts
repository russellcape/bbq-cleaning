import { Router } from 'express';
import type { Database } from '../db/client.ts';
import { photos, requests } from '../db/schema.ts';
import { customerReceipt, ownerAlert, type MailSettings } from '../email/messages.ts';
import { queueEmail } from '../email/outbox.ts';
import { limitRequests, refuseBots } from './limits.ts';
import {
  deletePhotos,
  processPhotos,
  receivePhotos,
  savePhotos,
  UnreadablePhotoError,
  type ProcessedPhoto,
} from './photos.ts';
import { holdTime, TimeNotOpenError } from '../schedule/bookings.ts';
import { jobMinutes } from '../schedule/rules.ts';
import { languageOf, readLanguage, requestText } from './text.ts';
import { fieldErrors, parseRequest } from './validation.ts';

export function requestRoutes(
  db: Database,
  uploadDir: string,
  mail: MailSettings | null,
  requestsPerHour: number,
) {
  const router = Router();

  router.post('/', readLanguage, limitRequests(requestsPerHour), receivePhotos, refuseBots);

  router.post('/', async (req, res) => {
    const language = languageOf(res);
    const text = requestText[language];
    const input = parseRequest(req.body, language);
    if (!input.success) {
      res.status(400).json({ errors: fieldErrors(input.error) });
      return;
    }

    let processed: ProcessedPhoto[];
    try {
      processed = await processPhotos((req.files as Express.Multer.File[] | undefined) ?? []);
    } catch (err) {
      if (!(err instanceof UnreadablePhotoError)) throw err;
      res.status(400).json({ errors: { photos: text.unreadablePhoto(err.originalName) } });
      return;
    }

    // Save the request, its photos, booking and emails together, or not at all.
    const { startsAt, ...fields } = input.data;
    const details = { ...fields, language };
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
        const booking =
          startsAt && (await holdTime(tx, request!.id, startsAt, jobMinutes(details)));
        if (mail) {
          const saved = { details, photoCount: processed.length, booking };
          await queueEmail(tx, ownerAlert(saved, mail));
          await queueEmail(tx, customerReceipt(saved, mail));
        }
        return booking;
      });
      res.status(201).json({ ok: true, booking });
    } catch (err) {
      await deletePhotos(uploadDir, processed);
      if (!(err instanceof TimeNotOpenError)) throw err;
      res.status(409).json({
        errors: { startsAt: text.timeTaken },
      });
    }
  });

  return router;
}
