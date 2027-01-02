import buttons from '../components/Button.module.css';
import { setHandled, type ChangeResult, type CustomerRequest } from './api.ts';
import { BookingActions } from './BookingActions.tsx';
import { EmailLink, PhoneLink } from './ContactLinks.tsx';
import { statusOf } from './groupRequests.ts';
import styles from './RequestCard.module.css';
import {
  appointmentTime,
  DetailList,
  jobDetails,
  LANGUAGE_NAMES,
  Photos,
} from './RequestDetails.tsx';

type Props = {
  request: CustomerRequest;
  timeZone: string;
  startOpen: boolean;
  onChange: (change: () => Promise<ChangeResult>, done: string) => Promise<string | undefined>;
};

export function RequestCard({ request, timeZone, startOpen, onChange }: Props) {
  const { booking } = request;

  return (
    <details className={styles.card} open={startOpen}>
      <summary className={styles.summary}>
        <span className={styles.name}>{request.name}</span>
        <span>{appointmentTime(request, timeZone)}</span>
        <span className={styles.status}>{statusOf(request)}</span>
      </summary>
      <div className={styles.body}>
        <DetailList
          details={[
            ['Phone', <PhoneLink phone={request.phone} />],
            ['Email', <EmailLink email={request.email} />],
            ['Language', LANGUAGE_NAMES[request.language]],
            ...jobDetails(request, timeZone),
          ]}
        />
        <Photos request={request} />
        {booking ? (
          <BookingActions
            key={booking.minutes}
            booking={booking}
            name={request.name}
            minutes={booking.minutes}
            onChange={onChange}
          />
        ) : (
          <button
            type="button"
            className={buttons.primary}
            onClick={() =>
              onChange(
                () => setHandled(request.id, !request.handledAt),
                request.handledAt
                  ? `${request.name} needs your attention again.`
                  : `${request.name} is marked as handled.`,
              )
            }
          >
            {request.handledAt ? 'Move back to attention' : 'Mark as handled'}
          </button>
        )}
      </div>
    </details>
  );
}
