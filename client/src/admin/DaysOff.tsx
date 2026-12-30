import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import type { FieldErrors } from '../api.ts';
import buttons from '../components/Button.module.css';
import { Field } from '../components/Field.tsx';
import { formatFullDay, formatMoment } from '../dates.ts';
import {
  addDaysOff,
  getDaysOff,
  InvalidError,
  removeDaysOff,
  SignedOutError,
  type DaysOffList,
} from './api.ts';
import styles from './DaysOff.module.css';

const FAILED: FieldErrors = { form: 'That did not work. Please try again.' };

export function DaysOff({ onSignedOut }: { onSignedOut: () => void }) {
  const [list, setList] = useState<DaysOffList>();
  const [firstDay, setFirstDay] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);

  // Makes a change, if any, then shows the latest list. True when it worked.
  const run = useCallback(
    async (change?: () => Promise<unknown>) => {
      setBusy(true);
      setErrors({});
      setDone('');
      try {
        await change?.();
        setList(await getDaysOff());
        return true;
      } catch (err) {
        if (err instanceof SignedOutError) onSignedOut();
        else setErrors(err instanceof InvalidError ? err.errors : FAILED);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [onSignedOut],
  );

  useEffect(() => {
    void run();
  }, [run]);

  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [errors]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const input = Object.fromEntries(new FormData(event.currentTarget));
    if (await run(() => addDaysOff(input))) {
      form.current?.reset();
      setFirstDay('');
      setDone('Those days are blocked.');
    }
  }

  async function unblock(id: number) {
    if (!busy && (await run(() => removeDaysOff(id)))) setDone('Those days are open again.');
  }

  return (
    <>
      <p className={styles.intro}>
        Customers cannot book on days you block. Appointments they already have stay in place.
      </p>
      <form ref={form} className={styles.form} onSubmit={handleSubmit} noValidate>
        <div className={styles.fields}>
          <Field name="startsOn" label="First day" error={errors.startsOn}>
            {(props) => (
              <input
                {...props}
                type="date"
                min={list?.today}
                value={firstDay}
                onChange={(event) => setFirstDay(event.target.value)}
                required
              />
            )}
          </Field>
          <Field name="endsOn" label="Last day" optional error={errors.endsOn}>
            {(props) => <input {...props} type="date" min={firstDay || list?.today} />}
          </Field>
          <Field name="note" label="Private note" optional error={errors.note}>
            {(props) => <input {...props} type="text" />}
          </Field>
        </div>
        <button type="submit" className={buttons.primary} aria-disabled={busy}>
          Block days
        </button>
      </form>
      <p role="status" className={styles.done}>
        {done}
      </p>
      {errors.form && (
        <p role="alert" className={styles.alert}>
          {errors.form}
        </p>
      )}

      <h2 className={styles.title}>Blocked days</h2>
      {list?.daysOff.length === 0 && <p>No days are blocked.</p>}
      <ul className={styles.list}>
        {list?.daysOff.map((day) => {
          const range =
            day.startsOn === day.endsOn
              ? formatFullDay(day.startsOn)
              : `${formatFullDay(day.startsOn)} to ${formatFullDay(day.endsOn)}`;
          return (
            <li key={day.id} className={styles.item}>
              <div>
                <p className={styles.range}>{range}</p>
                {day.note && <p>{day.note}</p>}
                {day.bookings.length > 0 && (
                  <div className={styles.clash}>
                    <p>
                      Still booked on {day.startsOn === day.endsOn ? 'this day' : 'these days'}:
                    </p>
                    <ul>
                      {day.bookings.map((booking) => (
                        <li key={booking.id}>
                          {booking.name}, {formatMoment(booking.startsAt, list.timeZone)} (
                          {booking.status})
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <button
                type="button"
                className={buttons.secondary}
                aria-label={`Unblock ${range}`}
                onClick={() => unblock(day.id)}
              >
                Unblock
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
