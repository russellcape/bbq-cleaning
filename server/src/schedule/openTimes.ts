import { rules, TIME_ZONE } from './rules.ts';

// We arrive between startsAt and endsAt, then work for about this many minutes.
export type Visit = { startsAt: Date; endsAt: Date; minutes: number };
export type DaysOff = { startsOn: string; endsOn: string }; // 'YYYY-MM-DD', inclusive
export type OpenDay = { date: string; times: string[] }; // when each open window starts

const MINUTE = 60_000;

export const closingTime = (date: Temporal.PlainDate) =>
  date.toZonedDateTime({ timeZone: TIME_ZONE, plainTime: rules.closes }).epochMilliseconds;

export const montrealDate = (moment: Date) =>
  Temporal.Instant.fromEpochMilliseconds(moment.getTime())
    .toZonedDateTimeISO(TIME_ZONE)
    .toPlainDate();

// The latest a visit can finish: arriving at the end of its window.
export const latestFinish = ({ endsAt, minutes }: Omit<Visit, 'startsAt'>) =>
  endsAt.getTime() + minutes * MINUTE;

export const visitsOn = (date: Temporal.PlainDate, visits: Visit[]) =>
  visits.filter(({ startsAt }) => montrealDate(startsAt).equals(date));

// Goes through one day's visits in order, arriving as early as each window and
// the visit before it allow. Returns what goes wrong, if anything.
export function dayProblem(date: Temporal.PlainDate, visits: Visit[]): 'late' | 'closing' | null {
  const inOrder = visits.toSorted((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  let free = -Infinity;
  let previousWindowEnd = -Infinity;
  for (const { startsAt, endsAt, minutes } of inOrder) {
    const arrival = Math.max(startsAt.getTime(), free);
    if (arrival > endsAt.getTime() || startsAt.getTime() < previousWindowEnd) return 'late';
    const finish = arrival + minutes * MINUTE;
    if (finish > closingTime(date)) return 'closing';
    free = finish + rules.travelMinutes * MINUTE;
    previousWindowEnd = endsAt.getTime();
  }
  return null;
}

// Every bookable day with the windows still open. Full days and days off have an
// empty list.
export function openTimes(
  now: Date,
  minutes: number,
  booked: Visit[],
  daysOff: DaysOff[] = [],
): OpenDay[] {
  const today = montrealDate(now);
  const earliest = now.getTime() + rules.noticeHours * 60 * MINUTE;

  return Array.from({ length: rules.daysAhead + 1 }, (_, offset) => {
    const date = today.add({ days: offset });
    const isDayOff = daysOff.some(
      ({ startsOn, endsOn }) => startsOn <= date.toString() && date.toString() <= endsOn,
    );
    if (isDayOff) return { date: date.toString(), times: [] };

    const visits = visitsOn(date, booked);
    const times = rules.windowStarts
      .map((plainTime) => date.toZonedDateTime({ timeZone: TIME_ZONE, plainTime }))
      .filter((start) => {
        const from = start.epochMilliseconds;
        const visit = {
          startsAt: new Date(from),
          endsAt: new Date(from + rules.windowMinutes * MINUTE),
          minutes,
        };
        return (
          from >= earliest &&
          latestFinish(visit) <= closingTime(date) &&
          dayProblem(date, [...visits, visit]) === null
        );
      })
      .map((start) => start.toString({ timeZoneName: 'never', smallestUnit: 'second' }));
    return { date: date.toString(), times };
  });
}
