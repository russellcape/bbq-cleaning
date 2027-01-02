import type { ReactNode } from 'react';
import { formatArrival } from '../../../shared/language.ts';
import { SERVICES } from '../../../shared/services.ts';
import { formatMoment } from '../dates.ts';
import { photoUrl, type CustomerRequest } from './api.ts';
import styles from './RequestDetails.module.css';

const SIZES = { small: 'Small', medium: 'Medium', large: 'Large' };
const CONDITIONS = { normal: 'Normal use', very_dirty: 'Very dirty' };
export const LANGUAGE_NAMES = { en: 'English', fr: 'French' };

export type Detail = [label: string, value: ReactNode];

export function DetailList({ details }: { details: Detail[] }) {
  return (
    <dl className={styles.details}>
      {details.map(([label, value]) => (
        <div key={label} className={styles.row}>
          <dt className={styles.label}>{label}</dt>
          <dd className={styles.value}>{value || 'Not given'}</dd>
        </div>
      ))}
    </dl>
  );
}

// What the customer told us about the job.
export const jobDetails = (request: CustomerRequest, timeZone: string): Detail[] => [
  ['Address', request.address],
  ['Service', SERVICES.en[request.service]],
  ...(request.service === 'bbq'
    ? ([
        ['BBQ size', request.bbqSize && SIZES[request.bbqSize]],
        ['Condition', request.condition && CONDITIONS[request.condition]],
      ] satisfies Detail[])
    : []),
  ['Sent', formatMoment(request.createdAt, timeZone)],
  ['Message', request.message && <span className={styles.message}>{request.message}</span>],
];

export function Photos({ request }: { request: CustomerRequest }) {
  if (request.photoIds.length === 0) return null;
  return (
    <ul className={styles.photos}>
      {request.photoIds.map((id, index) => (
        <li key={id}>
          <a href={photoUrl(id)} target="_blank" rel="noopener">
            <img
              className={styles.photo}
              src={photoUrl(id)}
              alt={`Open photo ${index + 1} from ${request.name}`}
              loading="lazy"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}

export const appointmentTime = ({ booking }: CustomerRequest, timeZone: string) =>
  booking
    ? `${formatMoment(booking.startsAt, timeZone)}, ${formatArrival(new Date(booking.startsAt), new Date(booking.endsAt), timeZone, 'en')}`
    : 'No appointment time';
