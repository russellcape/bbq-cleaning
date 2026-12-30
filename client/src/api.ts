export type FieldErrors = Partial<Record<string, string>>;

const FAILED: FieldErrors = {
  form: 'We could not send your request. Please try again, or call us instead.',
};

// Returns the problems to show, or null once the request is saved.
export async function sendRequest(data: Record<string, unknown>): Promise<FieldErrors | null> {
  try {
    const res = await fetch('/api/requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (res.ok) return null;
    const body = (await res.json()) as { errors?: FieldErrors };
    return body.errors ?? FAILED;
  } catch {
    return FAILED;
  }
}
