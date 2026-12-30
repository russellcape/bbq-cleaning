import { useState } from 'react';
import type { OpenDay } from '../api.ts';
import { addMonths, formatDay, formatMonth, monthOf, weeksOf } from '../dates.ts';
import styles from './Calendar.module.css';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

type Props = {
  days: OpenDay[];
  selected: string | null;
  onSelect: (date: string) => void;
};

export function Calendar({ days, selected, onSelect }: Props) {
  const openings = new Map(days.map((day) => [day.date, day.times.length]));
  const firstOpen = days.find((day) => day.times.length > 0) ?? days[0]!;
  const [month, setMonth] = useState(monthOf(selected ?? firstOpen.date));

  const isFirst = month <= monthOf(days[0]!.date);
  const isLast = month >= monthOf(days.at(-1)!.date);
  const hasOpenings = days.some((day) => monthOf(day.date) === month && day.times.length > 0);

  return (
    <div className={styles.calendar}>
      <div className={styles.header}>
        <button
          type="button"
          className={styles.move}
          aria-label="Previous month"
          aria-disabled={isFirst}
          onClick={() => !isFirst && setMonth(addMonths(month, -1))}
        >
          ‹
        </button>
        <p className={styles.month} aria-live="polite">
          {formatMonth(month)}
        </p>
        <button
          type="button"
          className={styles.move}
          aria-label="Next month"
          aria-disabled={isLast}
          onClick={() => !isLast && setMonth(addMonths(month, 1))}
        >
          ›
        </button>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            {WEEKDAYS.map((name) => (
              <th key={name} scope="col" abbr={name} className={styles.weekday}>
                {name.slice(0, 2)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeksOf(month).map((week, index) => (
            <tr key={index}>
              {week.map((date, weekday) => {
                if (!date) return <td key={weekday} />;
                const count = openings.get(date) ?? 0;
                return (
                  <td key={weekday} className={styles.cell}>
                    <button
                      type="button"
                      className={styles.day}
                      disabled={count === 0}
                      aria-pressed={date === selected}
                      aria-label={`${formatDay(date)}, ${count || 'no'} open ${count === 1 ? 'time' : 'times'}`}
                      onClick={() => onSelect(date)}
                    >
                      {Number(date.slice(8))}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!hasOpenings && <p className={styles.empty}>No open times this month.</p>}
    </div>
  );
}
