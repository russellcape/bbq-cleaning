import { useState } from 'react';
import buttons from '../components/Button.module.css';
import { setLength, setStatus, type CustomerRequest, type Decision } from './api.ts';
import styles from './BookingActions.module.css';

type Booking = NonNullable<CustomerRequest['booking']>;

type Props = {
  booking: Booking;
  name: string;
  minutes: number;
  // Does the change, then resolves to the reason if it was refused.
  onChange: (change: () => Promise<unknown>, done: string) => Promise<string | undefined>;
};

const DONE: Record<Decision, string> = {
  confirmed: 'is confirmed',
  declined: 'is declined',
  cancelled: 'is cancelled',
};

export function BookingActions({ booking, name, minutes, onChange }: Props) {
  const [asking, setAsking] = useState<'declined' | 'cancelled' | null>(null);
  const [length, setChosenLength] = useState(minutes);
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);

  const isOver = new Date(booking.endsAt) <= new Date();
  if (isOver) return null;

  async function run(change: () => Promise<unknown>, done: string) {
    if (busy) return;
    setBusy(true);
    setAsking(null);
    setProblem(await onChange(change, done));
    setBusy(false);
  }

  const decide = (status: Decision) =>
    run(() => setStatus(booking.id, status), `${name} ${DONE[status]}.`);

  const isActive = booking.status === 'pending' || booking.status === 'confirmed';
  const endWord = booking.status === 'pending' ? 'Decline' : 'Cancel';
  const endStatus = booking.status === 'pending' ? 'declined' : 'cancelled';

  return (
    <div className={styles.actions}>
      {problem && (
        <p role="alert" className={styles.problem}>
          {problem}
        </p>
      )}

      {isActive && (
        <div className={styles.length}>
          <label htmlFor={`length-${booking.id}`}>Cleaning length</label>
          <select
            id={`length-${booking.id}`}
            className={styles.select}
            value={length}
            onChange={(event) => setChosenLength(Number(event.target.value))}
          >
            {[120, 180, 240].map((option) => (
              <option key={option} value={option}>
                {option / 60} hours
              </option>
            ))}
          </select>
          {length !== minutes && (
            <button
              type="button"
              className={buttons.secondary}
              onClick={() =>
                run(
                  () => setLength(booking.id, length),
                  `${name} now has ${length / 60} hours.`,
                )
              }
            >
              Save length
            </button>
          )}
        </div>
      )}

      {asking ? (
        <div role="group" aria-label={`${endWord} this booking?`}>
          <p className={styles.question}>
            {endWord} this booking? The time opens up for other customers.
          </p>
          <div className={styles.row}>
            <button
              type="button"
              className={buttons.primary}
              onClick={() => decide(asking)}
            >
              Yes, {endWord.toLowerCase()} it
            </button>
            {/* Focused first, so pressing Enter twice cannot end a booking. */}
            <button
              type="button"
              className={buttons.secondary}
              autoFocus
              onClick={() => setAsking(null)}
            >
              Keep it
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.row}>
          {booking.status !== 'confirmed' && (
            <button
              type="button"
              className={buttons.primary}
              onClick={() => decide('confirmed')}
            >
              {isActive ? 'Confirm' : 'Confirm after all'}
            </button>
          )}
          {isActive && (
            <button
              type="button"
              className={buttons.secondary}
              onClick={() => setAsking(endStatus)}
            >
              {endWord}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
