import { sql } from 'drizzle-orm';
import express from 'express';
import type { Database } from './db/client.ts';

export function createApp(db: Database) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', async (_req, res) => {
    try {
      await db.execute(sql`select 1`);
      res.json({ ok: true });
    } catch (err) {
      console.error('Health check failed:', err);
      res.status(503).json({ ok: false });
    }
  });

  return app;
}
