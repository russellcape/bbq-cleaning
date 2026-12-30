-- starts_at and ends_at become the arrival window, and minutes the length of the work.
ALTER TABLE "bookings" ADD COLUMN "minutes" integer;--> statement-breakpoint
-- Bookings from before had an exact start time, so they keep a short window after it.
UPDATE "bookings" SET
  "minutes" = extract(epoch FROM "ends_at" - "starts_at") / 60,
  "ends_at" = least("ends_at", "starts_at" + interval '30 minutes');--> statement-breakpoint
ALTER TABLE "bookings" ALTER COLUMN "minutes" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_minutes_positive" CHECK ("bookings"."minutes" > 0);
