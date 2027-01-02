import { useCallback, useEffect, useState, type ComponentType } from 'react';
import type { FieldErrors } from '../api.ts';
import { business } from '../../../shared/business.ts';
import styles from './AdminApp.module.css';
import { getSession, signOut } from './api.ts';
import { Contacts } from './Contacts.tsx';
import { DaysOff } from './DaysOff.tsx';
import { Requests } from './Requests.tsx';
import { SignIn } from './SignIn.tsx';
import { Visitors } from './Visitors.tsx';

type Status = 'loading' | 'signedOut' | 'signedIn';

type View = {
  hash: string;
  label: string;
  title: string;
  Content: ComponentType<{ onSignedOut: () => void; subpage: string }>;
};

const VIEWS: View[] = [
  { hash: '', label: 'Bookings', title: 'Requests and bookings', Content: Requests },
  { hash: '#contacts', label: 'Contacts', title: 'Contacts', Content: Contacts },
  { hash: '#days-off', label: 'Days off', title: 'Days off', Content: DaysOff },
  { hash: '#visitors', label: 'Visitors', title: 'Website visitors', Content: Visitors },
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

  // Such as '#contacts/12'.
  const [page, subpage = ''] = hash.split('/');
  const view = VIEWS.find((item) => item.hash === page) ?? VIEWS[0]!;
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
              {VIEWS.map((item) => (
                <a
                  key={item.label}
                  className={styles.link}
                  href={`/admin${item.hash || '#'}`}
                  aria-current={item === view ? 'page' : undefined}
                >
                  {item.label}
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
            <h1 className={styles.title}>{view.title}</h1>
            <view.Content onSignedOut={handleSignedOut} subpage={subpage} />
          </>
        )}
      </main>
    </>
  );
}
