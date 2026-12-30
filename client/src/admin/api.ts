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
  bbqSize: 'small' | 'medium' | 'large' | null;
  condition: 'normal' | 'very_dirty' | null;
  createdAt: string;
  handledAt: string | null;
  photoIds: number[];
  booking: { id: number; startsAt: string; endsAt: string; status: BookingStatus } | null;
};

export type RequestList = { timeZone: string; requests: CustomerRequest[] };

export class SignedOutError extends Error {}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/admin${path}`, init);
  if (res.status === 401) throw new SignedOutError();
  if (!res.ok) throw new Error(`Admin request failed: ${res.status}`);
  return (await res.json()) as T;
}

export const getRequests = () => call<RequestList>('/requests');

export const setHandled = (id: number, handled: boolean) =>
  call(`/requests/${id}/handled`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ handled }),
  });

export const photoUrl = (id: number) => `/api/admin/photos/${id}`;
