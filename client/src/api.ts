import type { Service } from '../../shared/services.ts';

export type FieldErrors = Partial<Record<string, string>>;

const FAILED: FieldErrors = {
  form: 'We could not send your request. Please try again, or call us instead.',
};

export type Booking = { startsAt: string; minutes: number; timeZone: string };

type SendResult =
  | { errors: FieldErrors; booking?: undefined }
  | { errors: null; booking: Booking | null };

export async function sendRequest(data: FormData): Promise<SendResult> {
  try {
    const res = await fetch('/api/requests', { method: 'POST', body: data });
    const body = (await res.json()) as { errors?: FieldErrors; booking?: Booking | null };
    if (res.ok) return { errors: null, booking: body.booking ?? null };
    return { errors: body.errors ?? FAILED };
  } catch {
    return { errors: FAILED };
  }
}

export type OpenDay = { date: string; times: string[] };
export type Schedule = { timeZone: string; minutes: number; days: OpenDay[] };

export type Job = { service: Service; bbqSize: string; condition: string };

export async function getOpenTimes(job: Job, signal: AbortSignal): Promise<Schedule> {
  const query = new URLSearchParams(job);
  const res = await fetch(`/api/schedule/open-times?${query}`, { signal });
  if (!res.ok) throw new Error(`Open times failed: ${res.status}`);
  return (await res.json()) as Schedule;
}
