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

const { OWNER_EMAIL: ownerEmail, SITE_URL: siteUrl } = process.env;
const send = createSend(process.env);
const mail = send && ownerEmail && siteUrl ? { ownerEmail, siteUrl } : null;
if (send) startOutbox(db, send);
if (!mail) console.warn('Email is not set up, so no notifications are sent. See .env.example.');

const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH;

const isLive = process.env.NODE_ENV === 'production';
const clientDir = isLive ? fileURLToPath(new URL('../../client/dist', import.meta.url)) : undefined;
const proxies = Number(process.env.TRUST_PROXIES) || 0;

createApp({ db, uploadDir, adminPasswordHash, mail, clientDir, proxies }).listen(PORT, HOST, (err) => {
  if (err) {
    console.error(`Could not start the server: ${err.message}`);
    process.exit(1);
  }
  console.log(`${isLive ? 'Site' : 'API'} running at http://${HOST}:${PORT}`);
});
