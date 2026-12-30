import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openTimes, type Busy } from '../src/schedule/openTimes.ts';
import { jobMinutes, type Job } from '../src/schedule/rules.ts';

// Noon on June 1 in Montreal, so June 3 is the first full day.
const now = new Date('2027-06-01T12:00:00-04:00');
const booking = (from: string, to: string, day = '2027-06-03'): Busy => ({
  startsAt: new Date(`${day}T${from}:00-04:00`),
  endsAt: new Date(`${day}T${to}:00-04:00`),
});

const timesOn = (date: string, hours: number, busy: Busy[] = [], at = now) =>
  openTimes(at, hours * 60, busy)
    .find((day) => day.date === date)!
    .times.map((time) => time.slice(11, 16));

test('cleaning length depends on size and condition', () => {
  const minutes = (service: Job['service'], bbqSize: Job['bbqSize'], condition: Job['condition']) =>
    jobMinutes({ service, bbqSize, condition });
  assert.equal(minutes('bbq', 'small', 'normal'), 120);
  assert.equal(minutes('bbq', 'small', 'very_dirty'), 180);
  assert.equal(minutes('bbq', 'medium', 'normal'), 180);
  assert.equal(minutes('bbq', 'medium', 'very_dirty'), 240);
  assert.equal(minutes('bbq', 'large', 'normal'), 240);
  assert.equal(minutes('bbq', 'large', 'very_dirty'), 240);
  assert.equal(minutes('bbq', 'small', null), 180, 'plans for the longest it could be');
  assert.equal(minutes('bbq', null, 'normal'), 240);
  assert.equal(minutes('bbq', null, null), 240);
  assert.equal(minutes('gasket', null, null), 60);
  assert.equal(minutes('charcoal', null, null), 120);
  assert.equal(minutes('outdoor_kitchen', null, null), 360);
});

test('a free day runs every 30 minutes and finishes by 8pm', () => {
  for (const [hours, last, count] of [[2, '18:00', 19], [3, '17:00', 17], [4, '16:00', 15]] as const) {
    const times = timesOn('2027-06-03', hours);
    assert.deepEqual([times[0], times[1], times.at(-1)], ['09:00', '09:30', last]);
    assert.equal(times.length, count);
  }
});

test('keeps 30 minutes free on both sides of a booking', () => {
  const times = timesOn('2027-06-03', 2, [booking('13:00', '15:00')]);
  assert.deepEqual(times.slice(0, 5), ['09:00', '09:30', '10:00', '10:30', '15:30']);
});

test('a longer cleaning needs a bigger gap', () => {
  const busy = [booking('09:00', '11:00'), booking('14:30', '16:30')];
  assert.deepEqual(timesOn('2027-06-03', 2, busy), ['11:30', '12:00', '17:00', '17:30', '18:00']);
  assert.deepEqual(timesOn('2027-06-03', 3, busy), ['17:00']);
  assert.deepEqual(timesOn('2027-06-03', 4, busy), []);
});

test('a booking only affects its own day', () => {
  const busy = [booking('09:00', '20:00')];
  assert.deepEqual(timesOn('2027-06-03', 2, busy), []);
  assert.equal(timesOn('2027-06-04', 2, busy).length, 19);
});

test('requires 24 hours of notice', () => {
  assert.deepEqual(timesOn('2027-06-01', 2), []);
  assert.equal(timesOn('2027-06-02', 2)[0], '12:00');
  const oneMinuteLater = new Date(now.getTime() + 60_000);
  assert.equal(timesOn('2027-06-02', 2, [], oneMinuteLater)[0], '12:30');
});

test('covers today plus 60 days', () => {
  const days = openTimes(now, 120, []);
  assert.equal(days.length, 61);
  assert.equal(days[0]!.date, '2027-06-01');
  assert.equal(days.at(-1)!.date, '2027-07-31');
});

test('uses the date in Montreal, not in UTC', () => {
  const lateEvening = new Date('2027-06-01T23:30:00-04:00'); // already June 2 in UTC
  assert.equal(openTimes(lateEvening, 120, [])[0]!.date, '2027-06-01');
});

test('keeps 9am at 9am when the clocks change', () => {
  const spring = openTimes(new Date('2027-03-10T12:00:00-05:00'), 120, []);
  const first = (date: string) => spring.find((day) => day.date === date)!.times[0];
  assert.equal(first('2027-03-13'), '2027-03-13T09:00:00-05:00');
  assert.equal(first('2027-03-14'), '2027-03-14T09:00:00-04:00');

  const autumn = openTimes(new Date('2027-11-01T12:00:00-04:00'), 120, []);
  const day = autumn.find((d) => d.date === '2027-11-07')!;
  assert.equal(day.times[0], '2027-11-07T09:00:00-05:00');
  assert.equal(day.times.length, 19);
});
