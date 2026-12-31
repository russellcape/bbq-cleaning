import { useEffect, useState } from 'react';
import { REPORT_SECONDS } from '../../../shared/visits.ts';
import { formatDay, formatShortDay } from '../dates.ts';
import { getVisitStats, SignedOutError, type VisitStats } from './api.ts';
import styles from './Visitors.module.css';

const sum = (days: VisitStats['days']) => days.reduce((total, day) => total + day.visits, 0);
const plural = (visits: number) => `${visits.toLocaleString('en-CA')} ${visits === 1 ? 'visit' : 'visits'}`;

function formatLength(seconds: number | null) {
  if (seconds === null) return '–';
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

// The first round number that fits, with a whole number halfway up.
function axisTop(highest: number) {
  for (let size = 1; ; size *= 10) {
    const top = [2, 4, 10].find((step) => step * size >= highest);
    if (top) return top * size;
  }
}

function DailyChart({ days }: { days: VisitStats['days'] }) {
  const top = axisTop(Math.max(...days.map((day) => day.visits)));
  const middle = days[Math.floor(days.length / 2)]!;
  return (
    <>
      <div className={styles.chart} aria-hidden="true">
        <div className={styles.axis}>
          {[top, top / 2, 0].map((tick) => (
            <span key={tick}>{tick.toLocaleString('en-CA')}</span>
          ))}
        </div>
        <div className={styles.plot}>
          {days.map(({ date, visits }) => (
            <div key={date} className={styles.day}>
              <div className={styles.column} style={{ height: `${(visits / top) * 100}%` }} />
              <p className={styles.tip}>
                <strong>{plural(visits)}</strong>
                <br />
                {formatDay(date)}
              </p>
            </div>
          ))}
        </div>
        <div className={styles.dates}>
          <span>{formatShortDay(days[0]!.date)}</span>
          <span>{formatShortDay(middle.date)}</span>
          <span>Today</span>
        </div>
      </div>
      <details className={styles.details}>
        <summary>Show as a table</summary>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">Day</th>
              <th scope="col">Visits</th>
            </tr>
          </thead>
          <tbody>
            {days.toReversed().map(({ date, visits }) => (
              <tr key={date}>
                <th scope="row">{formatDay(date)}</th>
                <td>{visits.toLocaleString('en-CA')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

type Row = { label: string; visits: number };

function Bars({ title, rows, total }: { title: string; rows: Row[]; total: number }) {
  return (
    <section className={styles.bars}>
      <h2 className={styles.title}>{title}</h2>
      <ul className={styles.list}>
        {rows.map(({ label, visits }) => (
          <li key={label}>
            <div className={styles.row}>
              <span>{label}</span>
              <strong>{visits.toLocaleString('en-CA')}</strong>
            </div>
            <div className={styles.track}>
              <div className={styles.bar} style={{ width: `${(visits / total) * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Visitors({ onSignedOut }: { onSignedOut: () => void }) {
  const [stats, setStats] = useState<VisitStats>();
  const [failed, setFailed] = useState(false);

  // Stays up to date for as long as the owner is looking at it.
  useEffect(() => {
    let left = false;
    async function load() {
      if (document.visibilityState !== 'visible') return;
      try {
        const latest = await getVisitStats();
        if (left) return;
        setStats(latest);
        setFailed(false);
      } catch (err) {
        if (left) return;
        if (err instanceof SignedOutError) onSignedOut();
        else setFailed(true);
      }
    }
    void load();
    const timer = setInterval(load, REPORT_SECONDS * 1000);
    document.addEventListener('visibilitychange', load);
    return () => {
      left = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [onSignedOut]);

  const alert = failed && (
    <p role="alert" className={styles.alert}>
      We could not load the latest numbers. Trying again shortly.
    </p>
  );
  if (!stats) return alert || <p role="status">Loading…</p>;

  const { days, steps, devices, languages, sources } = stats;
  const total = steps.visited;
  const tiles = [
    { label: 'On the website now', value: stats.now.toLocaleString('en-CA') },
    { label: 'Visits today', value: sum(days.slice(-1)).toLocaleString('en-CA') },
    { label: 'Visits in the last 7 days', value: sum(days.slice(-7)).toLocaleString('en-CA') },
    { label: `Typical visit, last ${days.length} days`, value: formatLength(stats.typicalSeconds) },
  ];

  return (
    <>
      {alert}
      <dl className={styles.tiles}>
        {tiles.map(({ label, value }) => (
          <div key={label} className={styles.tile}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <h2 className={styles.title}>Visits per day, last {days.length} days</h2>
      {total === 0 ? (
        <p>No visits yet. They appear here as soon as someone opens the website.</p>
      ) : (
        <>
          <DailyChart days={days} />
          <div className={styles.groups}>
            <Bars
              title="How far visitors get"
              total={total}
              rows={[
                { label: 'Opened the website', visits: steps.visited },
                { label: 'Reached the request form', visits: steps.form_seen },
                { label: 'Started filling it in', visits: steps.form_started },
                { label: 'Sent a request', visits: steps.sent },
              ]}
            />
            <Bars
              title="Where they come from"
              total={total}
              rows={sources.map(({ name, visits }) => ({
                label: name ?? 'Directly, or unknown',
                visits,
              }))}
            />
            <Bars
              title="Device"
              total={total}
              rows={[
                { label: 'Phone or tablet', visits: devices.mobile },
                { label: 'Computer', visits: devices.computer },
              ]}
            />
            <Bars
              title="Language"
              total={total}
              rows={[
                { label: 'French', visits: languages.fr },
                { label: 'English', visits: languages.en },
              ]}
            />
          </div>
          <p className={styles.note}>
            Visits are anonymous. Someone who comes back later counts as a new visit, and so do you
            when you open the website.
          </p>
        </>
      )}
    </>
  );
}
