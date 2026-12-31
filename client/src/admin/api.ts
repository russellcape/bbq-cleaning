import type { Language } from '../../../shared/language.ts';
import type { Service } from '../../../shared/services.ts';
import type { VisitStep } from '../../../shared/visits.ts';
import type { FieldErrors } from '../api.ts';

const FAILED: FieldErrors = { form: 'We could not reach the server. Please try again.' };

type Session = { signedIn: boolean; errors: FieldErrors };

async function session(method: 'GET' | 'POST' | 'DELETE', body?: object): Promise<Session> {
  try {
    const res = await fetch('/api/admin/session', {
      method,
      ...(body && {
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    });
    const data = (await res.json()) as Partial<Session>;
    if (res.ok) return { signedIn: data.signedIn === true, errors: {} };
    return { signedIn: false, errors: data.errors ?? FAILED };
  } catch {
    return { signedIn: false, errors: FAILED };
  }
}

export const getSession = () => session('GET');
export const signIn = (password: string) => session('POST', { password });
export const signOut = () => session('DELETE');

export type BookingStatus = 'pending' | 'confirmed' | 'declined' | 'cancelled';

export type CustomerRequest = {
  id: number;
  name: string;
  email: string;
  phone: string;
  address: string | null;
  message: string | null;
  language: Language;
  service: Service;
  bbqSize: 'small' | 'medium' | 'large' | null;
  condition: 'normal' | 'very_dirty' | null;
  createdAt: string;
  handledAt: string | null;
  photoIds: number[];
  booking: {
    id: number;
    // The arrival window.
    startsAt: string;
    endsAt: string;
    minutes: number; // estimated length
    status: BookingStatus;
  } | null;
};

export type RequestList = { timeZone: string; requests: CustomerRequest[] };

export class SignedOutError extends Error {}
// The server refused a change. Its message says why.
export class RefusedError extends Error {}

export class InvalidError extends Error {
  errors: FieldErrors;

  constructor(errors: FieldErrors) {
    super('Invalid input');
    this.errors = errors;
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/admin${path}`, init);
  if (res.status === 401) throw new SignedOutError();
  if (res.status === 409) {
    const { errors } = (await res.json()) as { errors: { form: string } };
    throw new RefusedError(errors.form);
  }
  if (res.status === 400) {
    throw new InvalidError(((await res.json()) as { errors: FieldErrors }).errors);
  }
  if (!res.ok) throw new Error(`Admin request failed: ${res.status}`);
  return (await res.json()) as T;
}

export const getRequests = () => call<RequestList>('/requests');

export type ChangeResult = { ok: true; emailed?: boolean };

const sendJson = (method: 'POST' | 'PUT', path: string, body: object) =>
  call<ChangeResult>(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

const put = (path: string, body: object) => sendJson('PUT', path, body);

export type Decision = Exclude<BookingStatus, 'pending'>;

export const setHandled = (id: number, handled: boolean) =>
  put(`/requests/${id}/handled`, { handled });
export const setStatus = (
  bookingId: number,
  input: { status: Decision; note?: string; tellCustomer?: boolean },
) => put(`/bookings/${bookingId}/status`, input);
export const setLength = (bookingId: number, minutes: number) =>
  put(`/bookings/${bookingId}/length`, { minutes });

export const photoUrl = (id: number) => `/api/admin/photos/${id}`;

export type DayOff = {
  id: number;
  startsOn: string;
  endsOn: string;
  note: string | null;
  // Appointments already booked on those days.
  bookings: { id: number; name: string; startsAt: string; status: BookingStatus }[];
};

export type DaysOffList = { today: string; timeZone: string; daysOff: DayOff[] };

export const getDaysOff = () => call<DaysOffList>('/days-off');
export const addDaysOff = (input: object) => sendJson('POST', '/days-off', input);
export const removeDaysOff = (id: number) => call(`/days-off/${id}`, { method: 'DELETE' });

export type VisitStats = {
  now: number; // on the website at this moment
  days: { date: string; visits: number }[]; // oldest first, ending today
  // The rest covers those same days.
  steps: Record<VisitStep, number>;
  typicalSeconds: number | null;
  devices: Record<'mobile' | 'computer', number>;
  languages: Record<Language, number>;
  sources: { name: string | null; visits: number }[]; // null when no website linked here
};

export const getVisitStats = () => call<VisitStats>('/visits');
