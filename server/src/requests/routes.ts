import { Router } from 'express';
import type { Database } from '../db/client.ts';
import { requests } from '../db/schema.ts';
import { fieldErrors, requestInput } from './validation.ts';

export function requestRoutes(db: Database) {
  const router = Router();

  router.post('/', async (req, res) => {
    const input = requestInput.safeParse(req.body ?? {});
    if (!input.success) {
      res.status(400).json({ errors: fieldErrors(input.error) });
      return;
    }
    await db.insert(requests).values(input.data);
    res.status(201).json({ ok: true });
  });

  return router;
}
