import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { sql } from 'drizzle-orm';
import { emails, requests } from '../src/db/schema.ts';
import { decisionEmail, formatAppointment } from '../src/email/messages.ts';
import { openTimes } from '../src/schedule/openTimes.ts';
import { startApi, type TestApi } from './api.ts';

const mail = { ownerEmail: 'owner@example.com', siteUrl: 'https://bbq.example' };
let api: TestApi;

before(async () => {
  api = await startApi('language', undefined, mail);
});

after(() => api?.close());

beforeEach(() => api.db.execute(sql`truncate requests, emails restart identity cascade`));

const customer = {
  name: 'Zoé Côté',
  email: 'zoe@example.com',
  phone: '514-555-1234',
  message: 'Deuxième étage.',
};

async function post(fields: object, language = 'fr-CA') {
  const res = await fetch(api.requestsUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'accept-language': language },
    body: JSON.stringify({ ...customer, ...fields }),
  });
  return {
    status: res.status,
    body: (await res.json()) as { errors?: Record<string, string> },
  };
}

test('appointments are written the Quebec way', () => {
  assert.equal(
    formatAppointment(new Date('2027-07-05T12:00:00Z'), new Date('2027-07-05T14:00:00Z'), 'fr'),
    'lundi 5 juillet 2027, arrivée entre 8 h et 10 h',
  );
});

test('problems are explained in the language of the customer', async () => {
  const french = await post({ name: '', email: 'nope', phone: '12', message: 'x'.repeat(2001) });
  assert.equal(french.status, 400);
  assert.deepEqual(french.body.errors, {
    name: 'Entrez votre nom.',
    email: 'Entrez une adresse courriel valide, comme nom@example.com.',
    phone: 'Entrez un numéro de téléphone à 10 chiffres, comme 514-555-1234.',
    message: 'Votre message ne doit pas dépasser 2000 caractères.',
  });
  const taken = await post({ address: '12 rue Test', startsAt: '2020-01-01T10:00:00Z' });
  assert.match(taken.body.errors!.startsAt!, /n’est plus libre/);
  assert.match((await post({ website: 'spam' })).body.errors!.form!, /nous appeler/);
  assert.equal((await post({ name: '' }, 'en-CA')).body.errors!.name, 'Enter your name.');
});

test('photo problems are explained in French', async () => {
  const data = new FormData();
  data.append('photos', new Blob(['not a photo'], { type: 'image/jpeg' }), 'grille.jpg');
  for (const [name, value] of Object.entries(customer)) data.append(name, value);
  const res = await fetch(api.requestsUrl, {
    method: 'POST',
    headers: { 'accept-language': 'fr-CA' },
    body: data,
  });
  const { errors } = (await res.json()) as { errors: { photos: string } };
  assert.match(errors.photos, /Nous n’avons pas pu ouvrir/);
});

test('the language is saved, and only the customer is written to in French', async () => {
  const startsAt = openTimes(new Date(), 120, [])[10]!.times[1]!;
  const booking = { address: '12 rue Test', bbqSize: 'small', condition: 'normal', startsAt };
  assert.equal((await post(booking)).status, 201);
  assert.equal((await api.db.select().from(requests))[0]!.language, 'fr');

  const [owner, receipt] = await api.db.select().from(emails).orderBy(emails.id);
  assert.equal(owner!.subject, 'New booking from Zoé Côté');
  assert.match(owner!.text, /Language: French/);
  assert.equal(receipt!.subject, 'Nous avons reçu votre demande de rendez-vous');
  assert.ok(receipt!.text.includes('arrivée entre 11 h et 13 h'));
  assert.match(receipt!.text, /Taille du BBQ : Petit\nÉtat : Usage normal/);
});

test('other languages fall back to English', async () => {
  assert.equal((await post({}, 'de')).status, 201);
  assert.equal((await api.db.select().from(requests))[0]!.language, 'en');
});

test('decisions are sent in French, with a link to the French site', () => {
  const booking = {
    email: customer.email,
    address: '12 rue Test',
    service: 'charcoal',
    language: 'fr',
    startsAt: new Date('2030-05-01T12:00:00Z'),
    endsAt: new Date('2030-05-01T14:00:00Z'),
    minutes: 180,
  } as const;
  const declined = decisionEmail('declined', booking, null, mail);
  assert.equal(declined.subject, 'Nous ne pouvons pas venir à l’heure demandée');
  assert.match(declined.text, /mercredi 1er mai 2030, arrivée entre 8 h et 10 h/);
  assert.ok(declined.text.includes('https://bbq.example/?lang=fr#request'));
  assert.match(decisionEmail('length', booking, null, mail).text, /Durée estimée : 3 heures/);
  assert.match(decisionEmail('confirmed', booking, null, mail).text, /Adresse :\n12 rue Test/);
});
