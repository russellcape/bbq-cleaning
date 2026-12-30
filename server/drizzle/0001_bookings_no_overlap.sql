-- Pending and confirmed bookings hold their slot; declined and cancelled free it.
-- '[)' leaves out the end time, so back-to-back bookings are allowed.
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (tstzrange("starts_at", "ends_at", '[)') WITH &&)
  WHERE ("status" IN ('pending', 'confirmed'));
