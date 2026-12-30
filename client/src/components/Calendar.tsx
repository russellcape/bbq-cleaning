import { useState, useSyncExternalStore } from 'react';
import type { OpenDay } from '../api.ts';
import { addMonths, capitalize, formatDay, formatMonth, monthOf, weeksOf } from '../dates.ts';
import { useLanguage } from '../i18n/language.tsx';
import styles from './Calendar.module.css';

// Two months fit side by side, except on phones. Matches TimePicker.module.css.
const wide = matchMedia('(min-width: 45.01rem)');

const useIsWide = () =>
  useSyncExternalStore(
    (onChange) => {
      wide.addEventListener('change', onChange);
      return () => wide.removeEventListener('change', onChange);
    },
    () => wide.matches,
  );

type Props = {
  days: OpenDay[];
  selected: string | null;
  onSelect: (date: string) => void;
};

export function Calendar({ days, selected, onSelect }: Props) {
  const { language, text } = useLanguage();
  const openings = new Map(days.map((day) => [day.date, day.times.length]));
  const firstOpen = days.find((day) => day.times.length > 0) ?? days[0]!;
  const [chosenMonth, setMonth] = useState(monthOf(selected ?? firstOpen.date));

  const count = useIsWide() ? 2 : 1;
  const firstMonth = monthOf(days[0]!.date);
  const lastMonth = monthOf(days.at(-1)!.date);
  // Never leaves an empty month beside the last one.
  const lastStart = addMonths(lastMonth, 1 - count);
  const month = chosenMonth > lastStart ? lastStart : chosenMonth;
  const months = Array.from({ length: count }, (_, i) => addMonths(month, i));

  const isFirst = month <= firstMonth;
  const isLast = month >= lastStart;
  const hasOpenings = days.some((day) => months.includes(monthOf(day.date)) && day.times.length > 0);

  return (
    <div className={styles.calendar}>
      <div className={styles.months}>
        <button
          type="button"
          className={`${styles.move} ${styles.previous}`}
          aria-label={text.calendar.previous}
          aria-disabled={isFirst}
          onClick={() => !isFirst && setMonth(addMonths(month, -1))}
        >
          ‹
        </button>
        <button
          type="button"
          className={`${styles.move} ${styles.next}`}
          aria-label={text.calendar.next}
          aria-disabled={isLast}
          onClick={() => !isLast && setMonth(addMonths(month, 1))}
        >
          ›
        </button>
        {months.map((shown, position) => (
          <div key={position} className={styles.panel}>
            <p id={`month-${position}`} className={styles.month} aria-live="polite">
              {capitalize(formatMonth(shown, language))}
            </p>
            <table className={styles.table} aria-labelledby={`month-${position}`}>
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
                {weeksOf(shown).map((week, index) => (
                  <tr key={index}>
                    {week.map((date, weekday) => {
                      if (!date) return <td key={weekday} />;
                      const times = openings.get(date) ?? 0;
                      return (
                        <td key={weekday} className={styles.cell}>
                          <button
                            type="button"
                            className={styles.day}
                            disabled={times === 0}
                            aria-pressed={date === selected}
                            aria-label={`${formatDay(date, language)}, ${text.calendar.openTimes(times)}`}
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
          </div>
        ))}
      </div>
      {!hasOpenings && <p className={styles.empty}>{text.calendar.empty}</p>}
    </div>
  );
}
