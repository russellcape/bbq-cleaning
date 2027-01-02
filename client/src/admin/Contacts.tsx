import { useEffect, useState } from 'react';
import { Field } from '../components/Field.tsx';
import { formatMoment } from '../dates.ts';
import { getRequests, SignedOutError, type RequestList } from './api.ts';
import { EmailLink, PhoneLink } from './ContactLinks.tsx';
import styles from './Contacts.module.css';
import { groupContacts, searchContacts } from './groupContacts.ts';

export function Contacts({ onSignedOut }: { onSignedOut: () => void }) {
  const [list, setList] = useState<RequestList>();
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');

  // Load now, and again whenever the owner comes back to this tab.
  useEffect(() => {
    let left = false;
    async function load() {
      if (document.visibilityState !== 'visible') return;
      try {
        const latest = await getRequests();
        if (left) return;
        setList(latest);
        setFailed(false);
      } catch (err) {
        if (left) return;
        if (err instanceof SignedOutError) onSignedOut();
        else setFailed(true);
      }
    }
    void load();
    document.addEventListener('visibilitychange', load);
    return () => {
      left = true;
      document.removeEventListener('visibilitychange', load);
    };
  }, [onSignedOut]);

  const alert = failed && (
    <p role="alert" className={styles.alert}>
      We could not load the latest contacts. Check your connection, then reload the page.
    </p>
  );
  if (!list) return alert || <p role="status">Loading…</p>;

  const contacts = groupContacts(list.requests);
  const shown = searchContacts(contacts, search);
  const day = (moment: string) => formatMoment(moment, list.timeZone);

  return (
    <>
      {alert}
      <p className={styles.intro}>
        Everyone who has sent a request, with the details from their latest one.
      </p>
      {contacts.length === 0 ? (
        <p>No contacts yet. Customers appear here once they send a request.</p>
      ) : (
        <>
          <div className={styles.search}>
            <Field name="search" label="Search by name, phone, email or address" error={undefined}>
              {(props) => (
                <input
                  {...props}
                  type="search"
                  autoComplete="off"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              )}
            </Field>
          </div>
          <p role="status" className={styles.count}>
            {shown.length === 0
              ? 'No contacts match your search.'
              : `${shown.length} ${shown.length === 1 ? 'contact' : 'contacts'}`}
          </p>
          <ul className={styles.list}>
            {shown.map((contact) => (
              <li key={contact.key} className={styles.item}>
                <div>
                  <h2 className={styles.name}>{contact.name}</h2>
                  <p>{contact.address ?? 'No address given'}</p>
                  {contact.language === 'fr' && <p>Prefers French</p>}
                </div>
                <div>
                  <p>
                    <PhoneLink phone={contact.phone} />
                  </p>
                  <p>
                    <EmailLink email={contact.email} />
                  </p>
                </div>
                <div>
                  {contact.nextVisit && <p>Next appointment: {day(contact.nextVisit)}</p>}
                  {contact.lastVisit && <p>Last appointment: {day(contact.lastVisit)}</p>}
                  <p>
                    {contact.requestCount === 1
                      ? 'Request sent: '
                      : `${contact.requestCount} requests, latest: `}
                    {day(contact.lastRequestAt)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
