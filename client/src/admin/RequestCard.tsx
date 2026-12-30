import type { ReactNode } from 'react';
import buttons from '../components/Button.module.css';
import { formatMoment, formatTimeRange } from '../dates.ts';
import { photoUrl, type CustomerRequest } from './api.ts';
import { statusOf } from './groupRequests.ts';
import styles from './RequestCard.module.css';

const SIZES = { small: 'Small', medium: 'Medium', large: 'Large' };
const CONDITIONS = { normal: 'Normal use', very_dirty: 'Very dirty' };

type Props = {
  request: CustomerRequest;
  timeZone: string;
  startOpen: boolean;
  onHandled: (handled: boolean) => void;
};

export function RequestCard({ request, timeZone, startOpen, onHandled }: Props) {
  const { booking, photoIds } = request;
  const minutes = booking
    ? (Date.parse(booking.endsAt) - Date.parse(booking.startsAt)) / 60_000
    : 0;

  const details: [string, ReactNode][] = [
    ['Phone', <a href={`tel:+1${request.phone.replaceAll('-', '')}`}>{request.phone}</a>],
    ['Email', <a href={`mailto:${encodeURIComponent(request.email).replace('%40', '@')}`}>{request.email}</a>],
    ['Address', request.address],
    ['BBQ size', request.bbqSize && SIZES[request.bbqSize]],
    ['Condition', request.condition && CONDITIONS[request.condition]],
    ['Sent', formatMoment(request.createdAt, timeZone)],
    ['Message', request.message && <span className={styles.message}>{request.message}</span>],
  ];

  return (
    <details className={styles.card} open={startOpen}>
      <summary className={styles.summary}>
        <span className={styles.name}>{request.name}</span>
        <span>
          {booking
            ? `${formatMoment(booking.startsAt, timeZone)}, ${formatTimeRange(booking.startsAt, minutes, timeZone)}`
            : 'No appointment time'}
        </span>
        <span className={styles.status}>{statusOf(request)}</span>
      </summary>
      <div className={styles.body}>
        <dl className={styles.details}>
          {details.map(([label, value]) => (
            <div key={label} className={styles.row}>
              <dt className={styles.label}>{label}</dt>
              <dd className={styles.value}>{value || 'Not given'}</dd>
            </div>
          ))}
        </dl>
        {photoIds.length > 0 && (
          <ul className={styles.photos}>
            {photoIds.map((id, index) => (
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
        )}
        {!booking && (
          <button
            type="button"
            className={buttons.primary}
            onClick={() => onHandled(!request.handledAt)}
          >
            {request.handledAt ? 'Move back to attention' : 'Mark as handled'}
          </button>
        )}
      </div>
    </details>
  );
}
