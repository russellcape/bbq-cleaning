import { and, eq, gt, gte, inArray, ne, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { bookings, daysOff } from '../db/schema.ts';
import { closingTime, isFree, montrealDate, openTimes } from './openTimes.ts';
import { TIME_ZONE } from './rules.ts';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export class TimeNotOpenError extends Error {}

export const upcomingBookings = (db: Pick<Database, 'select'>, now: Date, exceptId = 0) =>
  db
    .select({ startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(
      and(
        inArray(bookings.status, ['pending', 'confirmed']),
        gt(bookings.endsAt, now),
        ne(bookings.id, exceptId),
      ),
    );

export const upcomingDaysOff = (db: Pick<Database, 'select'>, now: Date) =>
  db
    .select()
    .from(daysOff)
    .where(gte(daysOff.endsOn, montrealDate(now).toString()))
    .orderBy(daysOff.startsOn, daysOff.id);

// Any fixed number works, as long as nothing else uses it for a lock.
const BOOKING_LOCK = 514;

// Changes to bookings take turns until their transaction ends, so two of them
// can never both see the same time as open.
export const takeTurn = (tx: Transaction) =>
  tx.execute(sql`select pg_advisory_xact_lock(${BOOKING_LOCK})`);

// Holds a time as pending, or throws TimeNotOpenError.
export async function holdTime(
  tx: Transaction,
  requestId: number,
  startsAt: Date,
  minutes: number,
) {
  await takeTurn(tx);
  const now = new Date();
  const busy = await upcomingBookings(tx, now);
  const open = openTimes(now, minutes, busy, await upcomingDaysOff(tx, now))
    .flatMap((day) => day.times)
    .find((time) => new Date(time).getTime() === startsAt.getTime());
  if (!open) throw new TimeNotOpenError();

  const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
  await tx.insert(bookings).values({ requestId, startsAt, endsAt });
  return { startsAt: open, minutes, timeZone: TIME_ZONE };
}

export type Booking = typeof bookings.$inferSelect;
export type Decision = Exclude<Booking['status'], 'pending'>;

// Its message is written for the owner.
export class BookingChangeError extends Error {}

const ALLOWED: Record<Booking['status'], Decision[]> = {
  pending: ['confirmed', 'declined'],
  confirmed: ['cancelled'],
  declined: ['confirmed'],
  cancelled: ['confirmed'],
};

// Called with the booking before and after a change, inside its transaction.
type OnChange = (tx: Transaction, after: Booking, before: Booking) => Promise<void>;

// Runs one change on a booking. Returns false when there is no such booking.
function changeBooking(
  db: Database,
  id: number,
  change: (tx: Transaction, booking: Booking, now: Date) => Promise<Partial<Booking>>,
  onChange: OnChange,
) {
  return db.transaction(async (tx) => {
    await takeTurn(tx);
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, id));
    if (!booking) return false;
    const now = new Date();
    if (booking.endsAt <= now) throw new BookingChangeError('This appointment is already over.');
    const [updated] = await tx
      .update(bookings)
      .set(await change(tx, booking, now))
      .where(eq(bookings.id, id))
      .returning();
    await onChange(tx, updated!, booking);
    return true;
  });
}

export const decide = (db: Database, id: number, status: Decision, onChange: OnChange) =>
  changeBooking(
    db,
    id,
    async (tx, booking, now) => {
      if (!ALLOWED[booking.status].includes(status)) {
        throw new BookingChangeError(`This booking is already ${booking.status}.`);
      }
      const reopens = booking.status === 'declined' || booking.status === 'cancelled';
      if (reopens) {
        const others = await upcomingBookings(tx, now, id);
        if (!isFree(booking.startsAt.getTime(), booking.endsAt.getTime(), others)) {
          throw new BookingChangeError('Another booking has taken this time since then.');
        }
      }
      return { status };
    },
    onChange,
  );

export const changeLength = (
  db: Database,
  id: number,
  minutes: number,
  onChange: OnChange,
) =>
  changeBooking(
    db,
    id,
    async (tx, booking, now) => {
      if (booking.status !== 'pending' && booking.status !== 'confirmed') {
        throw new BookingChangeError(`This booking is already ${booking.status}.`);
      }
      const start = booking.startsAt.getTime();
      const end = start + minutes * 60_000;
      if (end > closingTime(montrealDate(booking.startsAt))) {
        throw new BookingChangeError('That would run past closing time.');
      }
      if (!isFree(start, end, await upcomingBookings(tx, now, id))) {
        throw new BookingChangeError(
          'That would run into the next booking or the travel time before it.',
        );
      }
      return { endsAt: new Date(end) };
    },
    onChange,
  );
