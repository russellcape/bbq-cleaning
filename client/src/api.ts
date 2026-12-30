export type FieldErrors = Partial<Record<string, string>>;

const FAILED: FieldErrors = {
  form: 'We could not send your request. Please try again, or call us instead.',
};

// Returns the problems to show, or null once the request is saved.
export async function sendRequest(data: FormData): Promise<FieldErrors | null> {
  try {
    const res = await fetch('/api/requests', { method: 'POST', body: data });
    if (res.ok) return null;
    const body = (await res.json()) as { errors?: FieldErrors };
    return body.errors ?? FAILED;
  } catch {
    return FAILED;
  }
}

export type OpenDay = { date: string; times: string[] };
export type Schedule = { timeZone: string; minutes: number; days: OpenDay[] };

export async function getOpenTimes(
  bbqSize: string,
  condition: string,
  signal: AbortSignal,
): Promise<Schedule> {
  const query = new URLSearchParams({ bbqSize, condition });
  const res = await fetch(`/api/schedule/open-times?${query}`, { signal });
  if (!res.ok) throw new Error(`Open times failed: ${res.status}`);
  return (await res.json()) as Schedule;
}
