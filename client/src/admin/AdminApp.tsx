import { useEffect, useState } from 'react';
import type { FieldErrors } from '../api.ts';
import { business } from '../business.ts';
import styles from './AdminApp.module.css';
import { getSession, signOut } from './api.ts';
import { Requests } from './Requests.tsx';
import { SignIn } from './SignIn.tsx';

type Status = 'loading' | 'signedOut' | 'signedIn';

export default function AdminApp() {
  const [status, setStatus] = useState<Status>('loading');
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    document.title = `Admin | ${business.name}`;
    getSession().then((session) => {
      setStatus(session.signedIn ? 'signedIn' : 'signedOut');
      setErrors(session.errors);
    });
  }, []);

  async function handleSignOut() {
    const { errors } = await signOut();
    setErrors(errors);
    if (!errors.form) setStatus('signedOut');
  }

  return (
    <>
      <meta name="robots" content="noindex" />
      <header className={styles.header}>
        <div className={styles.inner}>
          <a className={styles.name} href="/">
            {business.name}
          </a>
          {status === 'signedIn' && (
            <button type="button" className={styles.signOut} onClick={handleSignOut}>
              Sign out
            </button>
          )}
        </div>
      </header>
      <main className={styles.main}>
        {errors.form && (
          <p role="alert" className={styles.alert}>
            {errors.form}
          </p>
        )}
        {status === 'loading' && <p role="status">Loading…</p>}
        {status === 'signedOut' && <SignIn onSignedIn={() => setStatus('signedIn')} />}
        {status === 'signedIn' && (
          <>
            <h1 className={styles.title}>Requests and bookings</h1>
            <Requests onSignedOut={() => setStatus('signedOut')} />
          </>
        )}
      </main>
    </>
  );
}
