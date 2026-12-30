import { useEffect, useRef, useState } from 'react';
import { formatArrival, formatTimeRange } from '../../../shared/language.ts';
import { formatHours } from '../../../shared/services.ts';
import { getOpenTimes, type Job, type Schedule } from '../api.ts';
import { formatDay } from '../dates.ts';
import { useLanguage } from '../i18n/language.tsx';
import { Calendar } from './Calendar.tsx';
import styles from './TimePicker.module.css';

type Props = Job & {
  value: string | null;
  onChange: (start: string | null) => void;
  error: string | undefined;
  refresh: number; // changing it loads the open times again
};

type Result = { key: string; schedule: Schedule | null };

export function TimePicker({
  service,
  bbqSize,
  condition,
  value,
  onChange,
  error,
  refresh,
}: Props) {
  const { language, text } = useLanguage();
  const [result, setResult] = useState<Result>();
  const [attempt, setAttempt] = useState(0);
  const [date, setDate] = useState<string | null>(null);
  const [lostTime, setLostTime] = useState(false);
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
          setLostTime(true);
        }
        setResult({ key, schedule });
      })
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, schedule: null });
      });
    return () => controller.abort();
  }, [key, service, bbqSize, condition]);

  function pick(start: string | null) {
    setLostTime(false);
    onChange(start);
  }

  function renderTimes() {
    // While other times load, the ones already shown stay on screen.
    if (!result || (!result.schedule && result.key !== key)) {
      return <p role="status">{text.time.loading}</p>;
    }
    if (!result.schedule) {
      return (
        <p role="alert">
          {text.time.failed}{' '}
          <button type="button" className={styles.link} onClick={() => setAttempt(attempt + 1)}>
            {text.time.tryAgain}
          </button>
        </p>
      );
    }

    const { days, minutes, windowMinutes, timeZone } = result.schedule;
    const windowOf = (start: string) => {
      const from = new Date(start);
      return [from, new Date(from.getTime() + windowMinutes * 60_000)] as const;
    };
    const day = days.find((d) => d.date === date && d.times.length > 0);
    const chosenDay = value && days.find((d) => d.times.includes(value));

    return (
      <>
        <p>
          {text.time.pick}{' '}
          {text.time.lengthNote(
            service,
            Boolean(bbqSize && condition),
            formatHours(minutes, language),
          )}
        </p>
        <div className={styles.columns}>
          <Calendar days={days} selected={day?.date ?? null} onSelect={setDate} />
          {day && (
            <div role="group" aria-labelledby="times-title" className={styles.times}>
              <p id="times-title" className={styles.day}>
                {text.time.arrivalOn(formatDay(day.date, language))}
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
                      {formatTimeRange(...windowOf(start), timeZone, language)}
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
              {text.time.yours}{' '}
              <strong>
                {formatDay(chosenDay.date, language)},{' '}
                {formatArrival(...windowOf(value), timeZone, language)}
              </strong>
            </>
          )}
        </p>
        {chosenDay && (
          <button type="button" className={styles.link} onClick={() => pick(null)}>
            {text.time.clear}
          </button>
        )}
      </>
    );
  }

  return (
    <div role="group" aria-labelledby="time-title" className={styles.picker}>
      <h3 id="time-title" className={styles.title}>
        {text.time.title} <span className={styles.optional}>{text.optional}</span>
      </h3>
      {error && (
        <p role="alert" tabIndex={-1} data-form-error className={styles.notice}>
          {error}
        </p>
      )}
      {lostTime && !error && (
        <p role="alert" className={styles.notice}>
          {text.time.notOpen}
        </p>
      )}
      {renderTimes()}
    </div>
  );
}
