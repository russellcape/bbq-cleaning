import { useState } from 'react';
import type { OpenDay } from '../api.ts';
import { addMonths, capitalize, formatDay, formatMonth, monthOf, weeksOf } from '../dates.ts';
import { useLanguage } from '../i18n/language.tsx';
import styles from './Calendar.module.css';

type Props = {
  days: OpenDay[];
  selected: string | null;
  onSelect: (date: string) => void;
};

export function Calendar({ days, selected, onSelect }: Props) {
  const { language, text } = useLanguage();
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
          aria-label={text.calendar.previous}
          aria-disabled={isFirst}
          onClick={() => !isFirst && setMonth(addMonths(month, -1))}
        >
          ‹
        </button>
        <p className={styles.month} aria-live="polite">
          {capitalize(formatMonth(month, language))}
        </p>
        <button
          type="button"
          className={styles.move}
          aria-label={text.calendar.next}
          aria-disabled={isLast}
          onClick={() => !isLast && setMonth(addMonths(month, 1))}
        >
          ›
        </button>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            {text.calendar.weekdays.map((name) => (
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
                      aria-label={`${formatDay(date, language)}, ${text.calendar.openTimes(count)}`}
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
      {!hasOpenings && <p className={styles.empty}>{text.calendar.empty}</p>}
    </div>
  );
}
