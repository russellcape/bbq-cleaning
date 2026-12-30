import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { MailSettings } from '../src/email/messages.ts';
import { hashPassword } from '../src/admin/password.ts';
import { createApp } from '../src/app.ts';
import { openTestDatabase } from './database.ts';

export type TestApi = Awaited<ReturnType<typeof startApi>>;

// Runs the real API on a spare port with its own database and photo folder.
export async function startApi(
  label: string,
  adminPassword?: string,
  mail?: MailSettings,
  options: { requestsPerHour?: number; proxies?: number; clientDir?: string } = {},
) {
  const { pool, db } = await openTestDatabase(label);
  const uploadDir = await mkdtemp(join(tmpdir(), 'bbq-photos-'));
  const adminPasswordHash = adminPassword && (await hashPassword(adminPassword));
  const server = createApp({
    db,
    uploadDir,
    adminPasswordHash,
    mail: mail ?? null,
    requestsPerHour: 1000, // most tests send more than a customer would
    ...options,
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    db,
    uploadDir,
    baseUrl,
    requestsUrl: `${baseUrl}/api/requests`,
    async close() {
      server.close();
      await pool.end();
      await rm(uploadDir, { recursive: true });
    },
  };
}
