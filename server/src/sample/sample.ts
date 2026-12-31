import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eq, like, or, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { bookings, emails, photos, requests, visits } from '../db/schema.ts';
import { takeTurn } from '../schedule/bookings.ts';
import { montrealDate } from '../schedule/openTimes.ts';
import { jobMinutes, rules, TIME_ZONE } from '../schedule/rules.ts';
import { SAMPLE_DOMAIN, sampleCustomers } from './customers.ts';
import { SAMPLE_VISIT_PREFIX, sampleVisits } from './visits.ts';

const PHOTOS = fileURLToPath(new URL('./photos', import.meta.url));
const DAY = 24 * 60 * 60 * 1000;
const isSample = `%@${SAMPLE_DOMAIN}`;

export class NotEmptyError extends Error {}

const deleteFiles = (dir: string, filenames: string[]) =>
  Promise.all(filenames.map((filename) => rm(join(dir, filename), { force: true })));

// Fills an empty database. Refuses when there are requests already, so sample
// entries never mix with real ones.
export async function addSampleData(db: Database, uploadDir: string, now = new Date()) {
  const copied: string[] = [];
  await mkdir(uploadDir, { recursive: true });
  try {
    await db.transaction(async (tx) => {
      await takeTurn(tx);
      if ((await tx.$count(requests)) > 0) throw new NotEmptyError();

      await tx.insert(visits).values(sampleVisits(now));

      for (const [i, customer] of sampleCustomers.entries()) {
        const { sentDaysAgo, handled, photos: files = [], booking, ...details } = customer;
        const sentAt = new Date(now.getTime() - sentDaysAgo * DAY);
        const [request] = await tx
          .insert(requests)
          .values({
            ...details,
            email: `customer${i + 1}@${SAMPLE_DOMAIN}`,
            phone: `514-555-01${String(i + 1).padStart(2, '0')}`,
            createdAt: sentAt,
            handledAt: handled ? new Date(sentAt.getTime() + DAY) : null,
          })
          .returning({ id: requests.id });
        const requestId = request!.id;

        for (const originalName of files) {
          const filename = `${randomUUID()}.jpg`;
          copied.push(filename);
          await copyFile(join(PHOTOS, originalName), join(uploadDir, filename));
          await tx.insert(photos).values({ requestId, filename, originalName });
        }

        if (booking) {
          const start = montrealDate(now)
            .add({ days: booking.day })
            .toZonedDateTime({ timeZone: TIME_ZONE, plainTime: booking.time });
          const { service = 'bbq', bbqSize = null, condition = null } = details;
          const minutes = jobMinutes({ service, bbqSize, condition });
          await tx.insert(bookings).values({
            requestId,
            startsAt: new Date(start.epochMilliseconds),
            endsAt: new Date(start.add({ minutes: rules.windowMinutes }).epochMilliseconds),
            minutes,
            status: booking.status,
            createdAt: sentAt,
          });
        }
      }
    });
  } catch (err) {
    await deleteFiles(uploadDir, copied);
    throw err;
  }
  return sampleCustomers.length;
}

// Removes sample customers with their bookings, photos and emails, and
// sample visits, and nothing else.
export async function clearSampleData(db: Database, uploadDir: string) {
  const { removed, files } = await db.transaction(async (tx) => {
    await takeTurn(tx);
    const files = await tx
      .select({ filename: photos.filename })
      .from(photos)
      .innerJoin(requests, eq(photos.requestId, requests.id))
      .where(like(requests.email, isSample));
    const removed = await tx
      .delete(requests)
      .where(like(requests.email, isSample))
      .returning({ id: requests.id });
    await tx.delete(emails).where(or(like(emails.to, isSample), like(emails.replyTo, isSample)));
    await tx.delete(visits).where(like(sql`${visits.id}::text`, `${SAMPLE_VISIT_PREFIX}%`));
    return { removed: removed.length, files };
  });
  await deleteFiles(
    uploadDir,
    files.map(({ filename }) => filename),
  );
  return removed;
}
