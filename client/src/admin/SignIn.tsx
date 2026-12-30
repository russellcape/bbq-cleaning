import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { FieldErrors } from '../api.ts';
import buttons from '../components/Button.module.css';
import { Field } from '../components/Field.tsx';
import styles from './AdminApp.module.css';
import { signIn } from './api.ts';

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sending, setSending] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.select();
  }, [errors]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !input.current) return;
    if (!input.current.value) {
      setErrors({ password: 'Enter your password.' });
      return;
    }
    setSending(true);
    const session = await signIn(input.current.value);
    setSending(false);
    if (session.signedIn) onSignedIn();
    else setErrors(session.errors);
  }

  return (
    <>
      <h1 className={styles.title}>Admin sign-in</h1>
      <form className={styles.signIn} onSubmit={handleSubmit} noValidate>
        <Field name="password" label="Password" error={errors.password ?? errors.form}>
          {(props) => (
            <input
              {...props}
              ref={input}
              type="password"
              autoComplete="current-password"
              required
            />
          )}
        </Field>
        <button type="submit" className={buttons.primary} aria-disabled={sending}>
          {sending ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </>
  );
}
