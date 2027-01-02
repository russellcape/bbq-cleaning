import { useEffect, useRef } from 'react';
import styles from './ContactDetail.module.css';
import { EmailLink, PhoneLink } from './ContactLinks.tsx';
import type { Contact } from './groupContacts.ts';
import { statusOf } from './groupRequests.ts';
import {
  appointmentTime,
  DetailList,
  jobDetails,
  LANGUAGE_NAMES,
  Photos,
} from './RequestDetails.tsx';

// Customers leave out the city, since we only work in Montreal.
const placeOf = (address: string) => encodeURIComponent(`${address}, Montréal, QC`);

export function ContactDetail({ contact, timeZone }: { contact: Contact; timeZone: string }) {
  const { address, requests } = contact;
  const heading = useRef<HTMLHeadingElement>(null);

  // Start at the top, wherever the list was scrolled to.
  useEffect(() => {
    scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <>
      <a className={styles.back} href="/admin#contacts">
        All contacts
      </a>
      <h2 ref={heading} tabIndex={-1} className={styles.name}>
        {contact.name}
      </h2>
      <div className={styles.overview}>
        <DetailList
          details={[
            ['Phone', <PhoneLink phone={contact.phone} />],
            ['Email', <EmailLink email={contact.email} />],
            ['Language', LANGUAGE_NAMES[contact.language]],
            ['Address', address],
          ]}
        />
        {address && (
          <div>
            <iframe
              className={styles.map}
              title={`Map showing ${address}`}
              src={`https://www.google.com/maps?q=${placeOf(address)}&z=15&hl=en&output=embed`}
            />
            <a
              className={styles.directions}
              href={`https://www.google.com/maps/dir/?api=1&destination=${placeOf(address)}`}
              target="_blank"
              rel="noopener"
            >
              Get directions
            </a>
          </div>
        )}
      </div>

      <h3 className={styles.title}>{requests.length === 1 ? 'Request' : 'Requests'}</h3>
      <ul className={styles.list}>
        {requests.map((request) => (
          <li key={request.id} className={styles.request}>
            <p className={styles.summary}>
              <strong>{appointmentTime(request, timeZone)}</strong>
              <span>{statusOf(request)}</span>
            </p>
            <DetailList details={jobDetails(request, timeZone)} />
            <Photos request={request} />
          </li>
        ))}
      </ul>
    </>
  );
}
