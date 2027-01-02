import { useState } from 'react';
import { formatHours, LENGTHS } from '../../../shared/services.ts';
import buttons from '../components/Button.module.css';
import { Select } from '../components/Select.tsx';
import {
  setLength,
  setStatus,
  type ChangeResult,
  type CustomerRequest,
  type Decision,
} from './api.ts';
import { isOver } from './groupRequests.ts';
import styles from './BookingActions.module.css';

type Booking = NonNullable<CustomerRequest['booking']>;

type Props = {
  booking: Booking;
  name: string;
  minutes: number;
  // Does the change, then resolves to the reason if it was refused.
  onChange: (change: () => Promise<ChangeResult>, done: string) => Promise<string | undefined>;
};

const DONE: Record<Decision, string> = {
  confirmed: 'is confirmed',
  declined: 'is declined',
  cancelled: 'is cancelled',
};

export function BookingActions({ booking, name, minutes, onChange }: Props) {
  const [asking, setAsking] = useState<'declined' | 'cancelled' | null>(null);
  const [length, setChosenLength] = useState<number>(minutes);
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [tellCustomer, setTellCustomer] = useState(true);

  if (isOver(booking)) return null;

  async function run(change: () => Promise<ChangeResult>, done: string) {
    if (busy) return;
    setBusy(true);
    setAsking(null);
    setProblem(await onChange(change, done));
    setBusy(false);
  }

  const confirm = () =>
    run(() => setStatus(booking.id, { status: 'confirmed' }), `${name} ${DONE.confirmed}.`);
  const end = (status: 'declined' | 'cancelled') =>
    run(
      () => setStatus(booking.id, { status, note, tellCustomer }),
      `${name} ${DONE[status]}.`,
    );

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
          <label htmlFor={`length-${booking.id}`}>Estimated length</label>
          <Select
            id={`length-${booking.id}`}
            className={styles.select}
            value={length}
            onChange={(event) => setChosenLength(Number(event.target.value))}
          >
            {LENGTHS.map((option) => (
              <option key={option} value={option}>
                {formatHours(option)}
              </option>
            ))}
          </Select>
          {length !== minutes && (
            <button
              type="button"
              className={buttons.secondary}
              onClick={() =>
                run(
                  () => setLength(booking.id, length),
                  `${name} now has ${formatHours(length)}.`,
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
          <label className={styles.check}>
            <input
              type="checkbox"
              checked={tellCustomer}
              onChange={(event) => setTellCustomer(event.target.checked)}
            />
            Email the customer
          </label>
          {tellCustomer && (
            <div className={styles.note}>
              <label htmlFor={`note-${booking.id}`}>
                <strong>Note to the customer</strong> (optional)
              </label>
              <textarea
                id={`note-${booking.id}`}
                className={styles.select}
                rows={3}
                maxLength={500}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>
          )}
          <div className={styles.row}>
            <button
              type="button"
              className={buttons.primary}
              onClick={() => end(asking)}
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
              onClick={confirm}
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
