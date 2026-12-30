import { rules, TIME_ZONE } from './rules.ts';

export type Busy = { startsAt: Date; endsAt: Date };
export type DaysOff = { startsOn: string; endsOn: string }; // 'YYYY-MM-DD', inclusive
export type OpenDay = { date: string; times: string[] };

const MINUTE = 60_000;

// True when nothing overlaps, counting the travel time on both sides.
export function isFree(start: number, end: number, busy: Busy[]) {
  const travel = rules.travelMinutes * MINUTE;
  return busy.every(
    ({ startsAt, endsAt }) =>
      end + travel <= startsAt.getTime() || start >= endsAt.getTime() + travel,
  );
}

export const closingTime = (date: Temporal.PlainDate) =>
  date.toZonedDateTime({ timeZone: TIME_ZONE, plainTime: rules.closes }).epochMilliseconds;

export const montrealDate = (moment: Date) =>
  Temporal.Instant.fromEpochMilliseconds(moment.getTime())
    .toZonedDateTimeISO(TIME_ZONE)
    .toPlainDate();

// Every bookable day with its open start times. Full days and days off have an
// empty list.
export function openTimes(
  now: Date,
  minutes: number,
  busy: Busy[],
  daysOff: DaysOff[] = [],
): OpenDay[] {
  const today = montrealDate(now);
  const earliest = now.getTime() + rules.noticeHours * 60 * MINUTE;

  const days: OpenDay[] = [];
  for (let offset = 0; offset <= rules.daysAhead; offset++) {
    const date = today.add({ days: offset });
    const isDayOff = daysOff.some(
      ({ startsOn, endsOn }) => startsOn <= date.toString() && date.toString() <= endsOn,
    );
    if (isDayOff) {
      days.push({ date: date.toString(), times: [] });
      continue;
    }

    const closes = closingTime(date);

    const times: string[] = [];
    let start = date.toZonedDateTime({ timeZone: TIME_ZONE, plainTime: rules.opens });
    while (start.epochMilliseconds + minutes * MINUTE <= closes) {
      const from = start.epochMilliseconds;
      if (from >= earliest && isFree(from, from + minutes * MINUTE, busy)) {
        times.push(start.toString({ timeZoneName: 'never', smallestUnit: 'second' }));
      }
      start = start.add({ minutes: rules.startEveryMinutes });
    }
    days.push({ date: date.toString(), times });
  }
  return days;
}
