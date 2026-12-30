import { rules, TIME_ZONE } from './rules.ts';

export type Busy = { startsAt: Date; endsAt: Date };
export type OpenDay = { date: string; times: string[] };

const MINUTE = 60_000;

// Every bookable day with its open start times. Full days have an empty list.
export function openTimes(now: Date, minutes: number, busy: Busy[]): OpenDay[] {
  const today = Temporal.Instant.fromEpochMilliseconds(now.getTime())
    .toZonedDateTimeISO(TIME_ZONE)
    .toPlainDate();
  const earliest = now.getTime() + rules.noticeHours * 60 * MINUTE;
  const travel = rules.travelMinutes * MINUTE;

  const isFree = (start: number, end: number) =>
    busy.every(
      ({ startsAt, endsAt }) =>
        end + travel <= startsAt.getTime() || start >= endsAt.getTime() + travel,
    );

  const days: OpenDay[] = [];
  for (let offset = 0; offset <= rules.daysAhead; offset++) {
    const date = today.add({ days: offset });
    const at = (plainTime: Temporal.PlainTime) =>
      date.toZonedDateTime({ timeZone: TIME_ZONE, plainTime });
    const closes = at(rules.closes).epochMilliseconds;

    const times: string[] = [];
    let start = at(rules.opens);
    while (start.epochMilliseconds + minutes * MINUTE <= closes) {
      const from = start.epochMilliseconds;
      if (from >= earliest && isFree(from, from + minutes * MINUTE)) {
        times.push(start.toString({ timeZoneName: 'never', smallestUnit: 'second' }));
      }
      start = start.add({ minutes: rules.startEveryMinutes });
    }
    days.push({ date: date.toString(), times });
  }
  return days;
}
