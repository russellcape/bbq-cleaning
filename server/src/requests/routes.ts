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
import { fieldErrors, requestInput } from './validation.ts';

export function requestRoutes(db: Database, uploadDir: string) {
  const router = Router();

  router.post('/', receivePhotos, async (req, res) => {
    const input = requestInput.safeParse(req.body ?? {});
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

    // Save the request and its photos together, or not at all.
    try {
      await savePhotos(uploadDir, processed);
      await db.transaction(async (tx) => {
        const [request] = await tx
          .insert(requests)
          .values(input.data)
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
      });
    } catch (err) {
      await deletePhotos(uploadDir, processed);
      throw err;
    }
    res.status(201).json({ ok: true });
  });

  return router;
}
