import { useEffect, useRef, useState } from 'react';
import { formatHours } from '../../../shared/services.ts';
import { getOpenTimes, type Job, type Schedule } from '../api.ts';
import { formatDay, formatTimeRange } from '../dates.ts';
import { Calendar } from './Calendar.tsx';
import styles from './TimePicker.module.css';

type Props = Job & {
  value: string | null;
  onChange: (start: string | null) => void;
  error: string | undefined;
  refresh: number; // changing it loads the open times again
};

type Result = { key: string; schedule: Schedule | null };

// What the customer should know about the time we set aside.
function lengthNote({ service, bbqSize, condition }: Job, minutes: number) {
  const hours = formatHours(minutes);
  if (service === 'outdoor_kitchen') {
    return `Outdoor kitchens vary a lot, so we set aside ${hours}. Tell us what you have in the message, and we will adjust the length if needed.`;
  }
  if (service === 'bbq' && !(bbqSize && condition)) {
    return `We set aside ${hours} until we know more about the job. Choosing your BBQ size and condition above can show more times.`;
  }
  return `This takes about ${hours}.`;
}

export function TimePicker({
  service,
  bbqSize,
  condition,
  value,
  onChange,
  error,
  refresh,
}: Props) {
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  const [date, setDate] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const chosen = useRef({ value, onChange });

  useEffect(() => {
    chosen.current = { value, onChange };
  });

  const key = `${service}/${bbqSize}/${condition}/${attempt}/${refresh}`;

  useEffect(() => {
    const controller = new AbortController();
    getOpenTimes({ service, bbqSize, condition }, controller.signal)
      .then((schedule) => {
        const { value, onChange } = chosen.current;
        const stillOpen = schedule.days.some((day) => value && day.times.includes(value));
        if (value && !stillOpen) {
          onChange(null);
          setNotice('The time you picked is not open for this service. Please pick another.');
        }
        setResult({ key, schedule });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, schedule: null });
      });
    return () => controller.abort();
  }, [key, service, bbqSize, condition]);

  function pick(start: string | null) {
    setNotice('');
    onChange(start);
  }

  function renderTimes() {
    // While other times load, the ones already shown stay on screen.
    if (!result || (!result.schedule && result.key !== key)) {
      return <p role="status">Loading open times…</p>;
    }
    if (!result.schedule) {
      return (
        <p role="alert">
          We could not load the open times.{' '}
          <button type="button" className={styles.link} onClick={() => setAttempt(attempt + 1)}>
            Try again
          </button>
        </p>
      );
    }

    const { days, minutes, timeZone } = result.schedule;
    const day = days.find((d) => d.date === date && d.times.length > 0);
    const chosenDay = value && days.find((d) => d.times.includes(value));

    return (
      <>
        <p>
          Pick a day, then a start time.{' '}
          {lengthNote({ service, bbqSize, condition }, minutes)}
        </p>
        <div className={styles.columns}>
          <Calendar days={days} selected={day?.date ?? null} onSelect={setDate} />
          {day && (
            <div role="group" aria-labelledby="times-title" className={styles.times}>
              <p id="times-title" className={styles.day}>
                {formatDay(day.date)}
              </p>
              <ul className={styles.list}>
                {day.times.map((start) => (
                  <li key={start}>
                    <button
                      type="button"
                      className={styles.time}
                      aria-pressed={start === value}
                      onClick={() => pick(start)}
                    >
                      {formatTimeRange(start, minutes, timeZone)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <p role="status" className={styles.summary}>
          {chosenDay && (
            <>
              Your time:{' '}
              <strong>
                {formatDay(chosenDay.date)}, {formatTimeRange(value, minutes, timeZone)}
              </strong>
            </>
          )}
        </p>
        {chosenDay && (
          <button type="button" className={styles.link} onClick={() => pick(null)}>
            Clear time
          </button>
        )}
      </>
    );
  }

  return (
    <div role="group" aria-labelledby="time-title" className={styles.picker}>
      <h3 id="time-title" className={styles.title}>
        Appointment time <span className={styles.optional}>(optional)</span>
      </h3>
      {error && (
        <p role="alert" tabIndex={-1} data-form-error className={styles.notice}>
          {error}
        </p>
      )}
      {notice && !error && (
        <p role="alert" className={styles.notice}>
          {notice}
        </p>
      )}
      {renderTimes()}
    </div>
  );
}
