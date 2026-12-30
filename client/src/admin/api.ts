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
