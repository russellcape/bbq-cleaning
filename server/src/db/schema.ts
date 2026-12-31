import { sql } from 'drizzle-orm';
import { check, date, index, integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { VISIT_STEPS } from '../../../shared/visits.ts';

export const language = pgEnum('language', ['en', 'fr']);
export const service = pgEnum('service', ['bbq', 'charcoal', 'gasket', 'outdoor_kitchen']);
export const bbqSize = pgEnum('bbq_size', ['small', 'medium', 'large']);
export const bbqCondition = pgEnum('bbq_condition', ['normal', 'very_dirty']);
export const bookingStatus = pgEnum('booking_status', [
  'pending',
  'confirmed',
  'declined',
  'cancelled',
]);

// Later steps count as greater, so the furthest one can be kept with greatest().
export const visitStep = pgEnum('visit_step', VISIT_STEPS);
export const device = pgEnum('device', ['mobile', 'computer']);

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const requests = pgTable('requests', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  name: text().notNull(),
  email: text().notNull(),
  phone: text().notNull(),
  address: text(),
  message: text(),
  // What the customer was reading. Emails to them are written in it.
  language: language().notNull().default('en'),
  service: service().notNull().default('bbq'),
  // Only for the 'bbq' service.
  bbqSize: bbqSize('bbq_size'),
  condition: bbqCondition(),
  handledAt: timestamp('handled_at', { withTimezone: true }),
  createdAt: createdAt(),
});

export const photos = pgTable(
  'photos',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    requestId: integer('request_id')
      .notNull()
      .references(() => requests.id, { onDelete: 'cascade' }),
    filename: text().notNull().unique(),
    originalName: text('original_name'),
    createdAt: createdAt(),
  },
  (t) => [index('photos_request_id_idx').on(t.requestId)],
);

// Signed-in admin browsers. The id is a keyed hash of the cookie, never the cookie.
export const sessions = pgTable('sessions', {
  id: text().primaryKey(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: createdAt(),
});

// Anonymous visits to the website: nothing here says who the visitor was.
export const visits = pgTable(
  'visits',
  {
    id: uuid().primaryKey(), // made up by the browser, and forgotten when the tab closes
    language: language().notNull(),
    device: device().notNull(),
    source: text(), // the website that linked here, if any
    step: visitStep().notNull().default('visited'),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    index('visits_created_at_idx').on(t.createdAt),
    index('visits_last_seen_at_idx').on(t.lastSeenAt),
  ],
);

// Whole days when customers cannot book, first and last day included.
export const daysOff = pgTable(
  'days_off',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    note: text(),
    createdAt: createdAt(),
  },
  (t) => [check('days_off_ends_after_start', sql`${t.endsOn} >= ${t.startsOn}`)],
);

// Outbox: emails wait here until they are sent, so none is lost if sending fails.
export const emails = pgTable(
  'emails',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    to: text().notNull(),
    subject: text().notNull(),
    text: text().notNull(),
    replyTo: text('reply_to'),
    attempts: integer().notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    lastError: text('last_error'),
    createdAt: createdAt(),
  },
  (t) => [index('emails_waiting_idx').on(t.nextAttemptAt).where(sql`${t.sentAt} is null`)],
);

// Overlaps are blocked by the bookings_no_overlap constraint, which Drizzle
// cannot describe here. It is defined in the bookings_no_overlap migration.
export const bookings = pgTable(
  'bookings',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    requestId: integer('request_id')
      .notNull()
      .references(() => requests.id, { onDelete: 'cascade' }),
    // The window in which we arrive, not when the work starts and ends.
    startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
    endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
    minutes: integer().notNull(), // how long the work should take
    status: bookingStatus().notNull().default('pending'),
    createdAt: createdAt(),
  },
  (t) => [
    index('bookings_request_id_idx').on(t.requestId),
    check('bookings_ends_after_start', sql`${t.endsAt} > ${t.startsAt}`),
    check('bookings_minutes_positive', sql`${t.minutes} > 0`),
  ],
);
