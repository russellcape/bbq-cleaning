import { useCallback, useEffect, useState } from 'react';
import type { FieldErrors } from '../api.ts';
import { business } from '../../../shared/business.ts';
import styles from './AdminApp.module.css';
import { getSession, signOut } from './api.ts';
import { DaysOff } from './DaysOff.tsx';
import { Requests } from './Requests.tsx';
import { SignIn } from './SignIn.tsx';

type Status = 'loading' | 'signedOut' | 'signedIn';

const VIEWS = [
  { hash: '', label: 'Bookings' },
  { hash: '#days-off', label: 'Days off' },
];

export default function AdminApp() {
  const [hash, setHash] = useState(location.hash);
  const [status, setStatus] = useState<Status>('loading');
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    document.title = `Admin | ${business.en.name}`;
    getSession().then((session) => {
      setStatus(session.signedIn ? 'signedIn' : 'signedOut');
      setErrors(session.errors);
    });
  }, []);

  useEffect(() => {
    const update = () => setHash(location.hash);
    addEventListener('hashchange', update);
    return () => removeEventListener('hashchange', update);
  }, []);

  const showDaysOff = hash === '#days-off';
  const handleSignedOut = useCallback(() => setStatus('signedOut'), []);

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
            {business.en.name}
          </a>
          {status === 'signedIn' && (
            <nav aria-label="Admin" className={styles.nav}>
              {VIEWS.map(({ hash: target, label }) => (
                <a
                  key={label}
                  className={styles.link}
                  href={`/admin${target || '#'}`}
                  aria-current={showDaysOff === (target === '#days-off') ? 'page' : undefined}
                >
                  {label}
                </a>
              ))}
              <button type="button" className={styles.signOut} onClick={handleSignOut}>
                Sign out
              </button>
            </nav>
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
            <h1 className={styles.title}>{showDaysOff ? 'Days off' : 'Requests and bookings'}</h1>
            {showDaysOff ? (
              <DaysOff onSignedOut={handleSignedOut} />
            ) : (
              <Requests onSignedOut={handleSignedOut} />
            )}
          </>
        )}
      </main>
    </>
  );
}
