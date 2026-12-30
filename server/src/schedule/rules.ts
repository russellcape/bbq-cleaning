import type { Service } from '../../../shared/services.ts';
import type { bbqCondition, bbqSize } from '../db/schema.ts';

type Size = (typeof bbqSize.enumValues)[number];
type Condition = (typeof bbqCondition.enumValues)[number];

export const TIME_ZONE = 'America/Toronto'; // Montreal's time zone

export const rules = {
  // Customers pick a window, and we arrive at some point during it.
  windowStarts: ['08:00', '11:00', '14:00'].map((time) => Temporal.PlainTime.from(time)),
  windowMinutes: 120,
  closes: Temporal.PlainTime.from('20:00'), // jobs must finish by then
  travelMinutes: 30, // kept free between two appointments
  noticeHours: 24,
  daysAhead: 60,
};

const CLEANING_MINUTES: Record<Size, Record<Condition, number>> = {
  small: { normal: 120, very_dirty: 180 },
  medium: { normal: 180, very_dirty: 240 },
  large: { normal: 240, very_dirty: 240 },
};

const SERVICE_MINUTES: Record<Exclude<Service, 'bbq'>, number> = {
  charcoal: 120,
  gasket: 60,
  outdoor_kitchen: 360, // varies a lot, so the owner adjusts it after seeing the photos
};

export type Job = { service: Service; bbqSize: Size | null; condition: Condition | null };

// Without the size or condition, this plans for the longest cleaning it could be.
// The owner can shorten it later, but a job that runs over would delay the next one.
export const jobMinutes = ({ service, bbqSize, condition }: Job) =>
  service === 'bbq'
    ? CLEANING_MINUTES[bbqSize ?? 'large'][condition ?? 'very_dirty']
    : SERVICE_MINUTES[service];
