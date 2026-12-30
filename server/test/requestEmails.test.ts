import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { emails, requests } from '../src/db/schema.ts';
import { formatAppointment } from '../src/email/messages.ts';
import { openTimes } from '../src/schedule/openTimes.ts';
import { startApi, type TestApi } from './api.ts';

const OWNER = 'owner@example.com';
let api: TestApi;

before(async () => {
  const mail = { ownerEmail: OWNER, siteUrl: 'https://bbq.example' };
  api = await startApi('request_emails', undefined, mail);
});

after(() => api?.close());

beforeEach(() => api.db.execute(sql`truncate requests, emails restart identity cascade`));

const customer = {
  name: 'Zoé Côté',
  email: 'zoe@example.com',
  phone: '514-555-1234',
  message: 'Second floor.\nVisit https://spam.example',
};

const post = (fields: object, url = api.requestsUrl) =>
  fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...customer, ...fields }),
  });

const startsAt = () => openTimes(new Date(), 120, [])[10]!.times[1]!; // 11:00
const windowText = () => {
  const from = new Date(startsAt());
  return formatAppointment(from, new Date(from.getTime() + 2 * 3_600_000));
};
const booking = () => ({
  address: '12 rue Test',
  bbqSize: 'small',
  condition: 'very_dirty',
  startsAt: startsAt(),
});

async function queued() {
  const rows = await api.db.select().from(emails).orderBy(emails.id);
  return {
    owner: rows.find((email) => email.to === OWNER)!,
    customer: rows.find((email) => email.to === customer.email)!,
    count: rows.length,
  };
}

test('appointments are written in Montreal time', () => {
  assert.equal(
    formatAppointment(new Date('2027-07-05T15:00:00Z'), new Date('2027-07-05T17:00:00Z')),
    'Monday, July 5, 2027, arrival between 11 a.m. and 1 p.m.',
  );
});

test('a booking alerts the owner and tells the customer it is not confirmed', async () => {
  assert.equal((await post(booking())).status, 201);
  const sent = await queued();
  const time = windowText();
  assert.equal(sent.count, 2);

  assert.equal(sent.owner.subject, 'New booking from Zoé Côté');
  assert.equal(sent.owner.replyTo, customer.email);
  for (const text of [time, 'Estimated length: 3 hours', '12 rue Test', '514-555-1234', 'Very dirty', 'Second floor.', 'https://bbq.example/admin']) {
    assert.ok(sent.owner.text.includes(text), text);
  }

  assert.equal(sent.customer.subject, 'We received your booking request');
  assert.equal(sent.customer.replyTo, OWNER);
  assert.ok(sent.customer.text.includes(time));
  assert.doesNotMatch(sent.customer.text, /length/);
  assert.match(sent.customer.text, /not confirmed yet/);
});

test('emails name the service, without BBQ details that do not apply', async () => {
  await post({ ...booking(), service: 'charcoal' });
  const sent = await queued();
  for (const { text } of [sent.owner, sent.customer]) {
    assert.match(text, /Service: Charcoal BBQ cleaning/);
    assert.doesNotMatch(text, /BBQ size|Condition/);
  }
});

test('a written request sends the matching emails', async () => {
  assert.equal((await post({})).status, 201);
  const sent = await queued();
  assert.equal(sent.owner.subject, 'New request from Zoé Côté');
  assert.match(sent.owner.text, /No appointment time/);
  assert.equal(sent.customer.subject, 'We received your request');
  assert.doesNotMatch(sent.customer.text, /holding|appointment/);
});

test('the customer email never repeats free text, so it cannot carry spam', async () => {
  await post({ ...booking(), name: 'Buy at https://spam.example', address: 'https://spam.example' });
  assert.doesNotMatch(JSON.stringify((await queued()).customer), /spam/);
});

test('a line break in the name cannot reach the subject', async () => {
  await post({ name: 'Zoé\nBcc: victim@example.com' });
  assert.equal((await queued()).owner.subject, 'New request from Zoé Bcc: victim@example.com');
});

test('refused requests send nothing', async () => {
  assert.equal((await post({ email: 'nope' })).status, 400);
  assert.equal((await post({ ...booking(), startsAt: '2020-01-01T10:00:00Z' })).status, 409);
  assert.equal(await api.db.$count(emails), 0);
});

test('without email settings, requests are saved and nothing is queued', async () => {
  const quiet = await startApi('request_emails_off');
  try {
    assert.equal((await post({}, quiet.requestsUrl)).status, 201);
    assert.equal(await quiet.db.$count(requests), 1);
    assert.equal(await quiet.db.$count(emails), 0);
  } finally {
    await quiet.close();
  }
});
