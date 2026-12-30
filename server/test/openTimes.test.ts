import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openTimes, type Visit } from '../src/schedule/openTimes.ts';
import { jobMinutes, type Job } from '../src/schedule/rules.ts';

// Noon on June 1 in Montreal, so June 3 is the first full day.
const now = new Date('2027-06-01T12:00:00-04:00');
const visit = (from: string, to: string, hours: number, day = '2027-06-03'): Visit => ({
  startsAt: new Date(`${day}T${from}:00-04:00`),
  endsAt: new Date(`${day}T${to}:00-04:00`),
  minutes: hours * 60,
});
const morning = (hours: number) => visit('08:00', '10:00', hours);
const midday = (hours: number) => visit('11:00', '13:00', hours);
const afternoon = (hours: number) => visit('14:00', '16:00', hours);

const timesOn = (date: string, hours: number, booked: Visit[] = [], at = now) =>
  openTimes(at, hours * 60, booked)
    .find((day) => day.date === date)!
    .times.map((time) => time.slice(11, 16));
const june3 = (hours: number, ...booked: Visit[]) => timesOn('2027-06-03', hours, booked);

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

test('a free day has three arrival windows', () => {
  for (const hours of [1, 2, 3, 4]) assert.deepEqual(june3(hours), ['08:00', '11:00', '14:00']);
});

test('a job must finish by 8pm even when we arrive at the end of the window', () => {
  assert.deepEqual(june3(6), ['08:00', '11:00']);
  assert.deepEqual(june3(8), ['08:00']);
});

test('each window takes one customer', () => {
  assert.deepEqual(june3(1, midday(1)), ['08:00', '14:00']);
  assert.deepEqual(june3(1, morning(1), midday(1), afternoon(1)), []);
});

test('three jobs of up to 3 hours fit in a day', () => {
  assert.deepEqual(june3(3, morning(3), midday(3)), ['14:00']);
  assert.deepEqual(june3(3, morning(3), afternoon(3)), ['11:00']);
  assert.deepEqual(june3(3, midday(3), afternoon(3)), ['08:00']);
});

test('after two jobs of 4 hours it is too late for a third', () => {
  assert.deepEqual(june3(4, morning(4)), ['11:00', '14:00']);
  assert.deepEqual(june3(1, morning(4), midday(4)), []);
  // A job in between would make us late for the one after it.
  assert.deepEqual(june3(4, morning(4), afternoon(2)), []);
  assert.deepEqual(june3(3, morning(4), afternoon(2)), ['11:00']);
});

test('an outdoor kitchen leaves room for one more job', () => {
  assert.deepEqual(june3(2, morning(6)), ['14:00']);
  assert.deepEqual(june3(2, midday(6)), ['08:00']);
  assert.deepEqual(june3(6, afternoon(2)), ['08:00']);
});

test('a job the owner made longer cannot be pushed past closing time', () => {
  assert.deepEqual(june3(4, midday(3), afternoon(5)), []);
  assert.deepEqual(june3(2, midday(3), afternoon(5)), ['08:00']);
});

test('bookings from before the windows still keep their time', () => {
  const exact = visit('09:00', '09:30', 2);
  assert.deepEqual(june3(2, exact), ['11:00', '14:00']);
});

test('a booking only affects its own day', () => {
  const booked = [morning(8)];
  assert.deepEqual(timesOn('2027-06-03', 2, booked), []);
  assert.equal(timesOn('2027-06-04', 2, booked).length, 3);
});

test('requires 24 hours of notice', () => {
  assert.deepEqual(timesOn('2027-06-01', 2), []);
  assert.deepEqual(timesOn('2027-06-02', 2), ['14:00']);
  const at = (time: string) => new Date(`2027-06-01T${time}-04:00`);
  assert.deepEqual(timesOn('2027-06-02', 2, [], at('11:00:00')), ['11:00', '14:00']);
  assert.deepEqual(timesOn('2027-06-02', 2, [], at('11:00:01')), ['14:00']);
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

test('keeps 8am at 8am when the clocks change', () => {
  const spring = openTimes(new Date('2027-03-10T12:00:00-05:00'), 120, []);
  const first = (date: string) => spring.find((day) => day.date === date)!.times[0];
  assert.equal(first('2027-03-13'), '2027-03-13T08:00:00-05:00');
  assert.equal(first('2027-03-14'), '2027-03-14T08:00:00-04:00');

  const autumn = openTimes(new Date('2027-11-01T12:00:00-04:00'), 120, []);
  const day = autumn.find((d) => d.date === '2027-11-07')!;
  assert.equal(day.times[0], '2027-11-07T08:00:00-05:00');
  assert.equal(day.times.length, 3);
});
