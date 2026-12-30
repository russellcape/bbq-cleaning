import { LOCALES, type Language } from '../../shared/language.ts';
import type { Service } from '../../shared/services.ts';

export type FieldErrors = Partial<Record<string, string>>;

export type Booking = { startsAt: string; windowMinutes: number; minutes: number; timeZone: string };

type SendResult =
  | { errors: FieldErrors; booking?: undefined }
  | { errors: null; booking: Booking | null };

// The server writes its messages and emails to the customer in this language.
export async function sendRequest(
  data: FormData,
  language: Language,
  failed: string,
): Promise<SendResult> {
  try {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Accept-Language': LOCALES[language] },
      body: data,
    });
    const body = (await res.json()) as { errors?: FieldErrors; booking?: Booking | null };
    if (res.ok) return { errors: null, booking: body.booking ?? null };
    return { errors: body.errors ?? { form: failed } };
  } catch {
    return { errors: { form: failed } };
  }
}

export type OpenDay = { date: string; times: string[] };
export type Schedule = {
  timeZone: string;
  minutes: number;
  windowMinutes: number; // we arrive within this long after each time
  days: OpenDay[];
};

export type Job = { service: Service; bbqSize: string; condition: string };

export async function getOpenTimes(job: Job, signal: AbortSignal): Promise<Schedule> {
  const query = new URLSearchParams(job);
  const res = await fetch(`/api/schedule/open-times?${query}`, { signal });
  if (!res.ok) throw new Error(`Open times failed: ${res.status}`);
  return (await res.json()) as Schedule;
}
