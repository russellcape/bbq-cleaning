import { and, gt, inArray, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { bookings } from '../db/schema.ts';
import { openTimes } from './openTimes.ts';
import { TIME_ZONE } from './rules.ts';

type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export class TimeNotOpenError extends Error {}

export const upcomingBookings = (db: Pick<Database, 'select'>, now: Date) =>
  db
    .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(and(inArray(bookings.status, ['pending', 'confirmed']), gt(bookings.endsAt, now)));

// Any fixed number works, as long as nothing else uses it for a lock.
const BOOKING_LOCK = 514;

// Holds a time as pending, or throws TimeNotOpenError. Bookings take turns here
// until their transaction ends, so two customers cannot both see a time as open.
export async function holdTime(
  tx: Transaction,
  requestId: number,
  startsAt: Date,
  minutes: number,
) {
  await tx.execute(sql`select pg_advisory_xact_lock(${BOOKING_LOCK})`);
  const now = new Date();
  const open = openTimes(now, minutes, await upcomingBookings(tx, now))
    .flatMap((day) => day.times)
    .find((time) => new Date(time).getTime() === startsAt.getTime());
  if (!open) throw new TimeNotOpenError();

  const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
  await tx.insert(bookings).values({ requestId, startsAt, endsAt });
  return { startsAt: open, minutes, timeZone: TIME_ZONE };
}
