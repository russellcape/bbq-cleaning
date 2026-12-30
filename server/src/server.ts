import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { connect } from './db/client.ts';
import { startOutbox } from './email/outbox.ts';
import { createSend } from './email/transport.ts';

const PORT = Number(process.env.PORT) || 3000;
// Only reachable from this computer unless HOST is set.
const HOST = process.env.HOST || '127.0.0.1';

const { db } = connect(process.env.DATABASE_URL);

const uploadDir = process.env.UPLOAD_DIR || fileURLToPath(new URL('../uploads', import.meta.url));
mkdirSync(uploadDir, { recursive: true });

const send = createSend(process.env);
if (send) startOutbox(db, send);
else console.warn('Email is not set up: messages wait in the database. See .env.example.');

const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;

createApp({ db, uploadDir, adminPasswordHash }).listen(PORT, HOST, (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`API running at http://${HOST}:${PORT}`);
});
