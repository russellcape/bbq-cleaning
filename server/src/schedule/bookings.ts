import { and, eq, gt, gte, inArray, ne, sql } from 'drizzle-orm';
import type { Database } from '../db/client.ts';
import { bookings, daysOff } from '../db/schema.ts';
import { dayProblem, latestFinish, montrealDate, openTimes, visitsOn } from './openTimes.ts';
import { rules, TIME_ZONE } from './rules.ts';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export class TimeNotOpenError extends Error {}

export const upcomingBookings = (db: Pick<Database, 'select'>, now: Date, exceptId = 0) =>
  db
    .select({
      startsAt: bookings.startsAt,
      endsAt: bookings.endsAt,
      minutes: bookings.minutes,
    })
    .from(bookings)
    .where(
      and(
        inArray(bookings.status, ['pending', 'confirmed']),
        gt(sql`${bookings.endsAt} + ${bookings.minutes} * interval '1 minute'`, now),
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

// Holds a window as pending, or throws TimeNotOpenError.
export async function holdTime(
  tx: Transaction,
  requestId: number,
  startsAt: Date,
  minutes: number,
) {
  await takeTurn(tx);
  const now = new Date();
  const booked = await upcomingBookings(tx, now);
  const open = openTimes(now, minutes, booked, await upcomingDaysOff(tx, now))
    .flatMap((day) => day.times)
    .find((time) => new Date(time).getTime() === startsAt.getTime());
  if (!open) throw new TimeNotOpenError();

  const { windowMinutes } = rules;
  const endsAt = new Date(startsAt.getTime() + windowMinutes * 60_000);
  await tx.insert(bookings).values({ requestId, startsAt, endsAt, minutes });
  return { startsAt: open, windowMinutes, minutes, timeZone: TIME_ZONE };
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

// Whether a booking fits with the others that day.
async function problemWith(tx: Transaction, booking: Booking, now: Date) {
  const date = montrealDate(booking.startsAt);
  const others = visitsOn(date, await upcomingBookings(tx, now, booking.id));
  return dayProblem(date, [...others, booking]);
}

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
    if (latestFinish(booking) <= now.getTime()) throw new BookingChangeError('This appointment is already over.');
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
        if (await problemWith(tx, booking, now)) {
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
      const problem = await problemWith(tx, { ...booking, minutes }, now);
      if (problem === 'closing') {
        throw new BookingChangeError('The day would run past closing time.');
      }
      if (problem === 'late') {
        throw new BookingChangeError('That would make you late for the next booking.');
      }
      return { minutes };
    },
    onChange,
  );
