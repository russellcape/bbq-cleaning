import type { bbqCondition, bbqSize } from '../db/schema.ts';

type Size = (typeof bbqSize.enumValues)[number];
type Condition = (typeof bbqCondition.enumValues)[number];

export const TIME_ZONE = 'America/Toronto'; // Montreal's time zone

export const rules = {
  opens: Temporal.PlainTime.from('09:00'),
  closes: Temporal.PlainTime.from('20:00'), // jobs must finish by then
  startEveryMinutes: 30,
  travelMinutes: 30, // kept free between two appointments
  noticeHours: 24,
  daysAhead: 60,
};

const CLEANING_MINUTES: Record<Size, Record<Condition, number>> = {
  small: { normal: 120, very_dirty: 180 },
  medium: { normal: 180, very_dirty: 240 },
  large: { normal: 240, very_dirty: 240 },
};

// Lengths the owner can choose after seeing the photos.
export const LENGTHS = [120, 180, 240] as const;

// Without the size or condition, this plans for the longest job it could be.
// The owner can shorten it later, but a job that runs over would delay the next one.
export const cleaningMinutes = (size: Size | null, condition: Condition | null) =>
  CLEANING_MINUTES[size ?? 'large'][condition ?? 'very_dirty'];
