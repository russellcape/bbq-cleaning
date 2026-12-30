import { join } from 'node:path';
import express, { Router } from 'express';

// Serves the built site. Only the live server uses this: in development, Vite
// serves the pages instead.
export function website(clientDir: string) {
  const router = Router();
  // Names in /assets change whenever their content does, so browsers can keep them.
  router.use('/assets', express.static(join(clientDir, 'assets'), { immutable: true, maxAge: '1y' }));
  router.use(express.static(clientDir));
  router.get('/admin', (_req, res) => {
    res.set('X-Robots-Tag', 'noindex');
    res.sendFile('index.html', { root: clientDir });
  });
  return router;
}
