import type { CustomerRequest } from './api.ts';
import { isOver } from './groupRequests.ts';

export type Contact = {
  id: number; // of their first request, so it stays the same
  name: string;
  email: string;
  phone: string;
  address: string | null;
  language: CustomerRequest['language'];
  requests: CustomerRequest[]; // newest first
  // Confirmed appointments only.
  nextVisit: string | null;
  lastVisit: string | null;
};

// One contact per email address, with the details from their latest request.
export function groupContacts(requests: CustomerRequest[], now = new Date()): Contact[] {
  const byEmail = Map.groupBy(requests, (request) => request.email.toLowerCase());
  return [...byEmail.values()]
    .map((sent) => {
      const newestFirst = sent.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
      const latest = newestFirst[0]!;
      const visits = sent
        .flatMap(({ booking }) => (booking?.status === 'confirmed' ? [booking] : []))
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      return {
        id: Math.min(...sent.map((request) => request.id)),
        name: latest.name,
        email: latest.email,
        phone: latest.phone,
        // Written requests can leave it out, so look further back.
        address: newestFirst.find((request) => request.address)?.address ?? null,
        language: latest.language,
        requests: newestFirst,
        nextVisit: visits.find((visit) => !isOver(visit, now))?.startsAt ?? null,
        lastVisit: visits.findLast((visit) => isOver(visit, now))?.startsAt ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'en-CA'));
}

// So that "belanger" finds "Bélanger".
const simplify = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const digitsOf = (text: string) => text.replace(/\D/g, '');

export function searchContacts(contacts: Contact[], search: string) {
  const wanted = simplify(search);
  // Phone numbers match however they are typed, such as "(514) 555".
  const digits = /^[\d\s().+-]+$/.test(wanted) ? digitsOf(wanted).replace(/^1(?=\d{10}$)/, '') : '';
  return contacts.filter(
    ({ name, email, phone, address }) =>
      [name, email, address ?? ''].some((text) => simplify(text).includes(wanted)) ||
      (digits !== '' && digitsOf(phone).includes(digits)),
  );
}
