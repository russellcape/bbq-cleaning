import { count, desc, gte, sql } from 'drizzle-orm';
import { Router } from 'express';
import { REPORT_SECONDS, VISIT_STEPS } from '../../../shared/visits.ts';
import type { Database } from '../db/client.ts';
import { visits } from '../db/schema.ts';
import { montrealDate } from '../schedule/openTimes.ts';
import { TIME_ZONE } from '../schedule/rules.ts';

const DAYS = 30; // today included
const TOP_SOURCES = 5;
// Leaves time for a slow report before someone counts as gone.
const HERE_MS = (REPORT_SECONDS + 15) * 1000;

export function visitStatsRoutes(db: Database) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const now = new Date();
    const firstDay = montrealDate(now).subtract({ days: DAYS - 1 });
    const recent = gte(
      visits.createdAt,
      new Date(firstDay.toZonedDateTime(TIME_ZONE).epochMilliseconds),
    );
    // Sent as text in the query, not as a value, so that Postgres can see that
    // the selected and the grouped day are the same.
    const day = sql<string>`(${visits.createdAt} at time zone ${sql.raw(`'${TIME_ZONE}'`)})::date::text`;

    const [here, perDay, perStep, perDevice, perLanguage, sources, [typical]] = await Promise.all([
      db.$count(visits, gte(visits.lastSeenAt, new Date(now.getTime() - HERE_MS))),
      db.select({ key: day, visits: count() }).from(visits).where(recent).groupBy(day),
      db.select({ key: visits.step, visits: count() }).from(visits).where(recent).groupBy(visits.step),
      db
        .select({ key: visits.device, visits: count() })
        .from(visits)
        .where(recent)
        .groupBy(visits.device),
      db
        .select({ key: visits.language, visits: count() })
        .from(visits)
        .where(recent)
        .groupBy(visits.language),
      db
        .select({ name: visits.source, visits: count() })
        .from(visits)
        .where(recent)
        .groupBy(visits.source)
        .orderBy(desc(count()), visits.source)
        .limit(TOP_SOURCES),
      // The middle value: one tab left open all day does not change it.
      db
        .select({
          seconds: sql<number | null>`percentile_cont(0.5) within group (
            order by extract(epoch from ${visits.lastSeenAt} - ${visits.createdAt}))`,
        })
        .from(visits)
        .where(recent),
    ]);

    const visitsFor = (rows: { key: string; visits: number }[], key: string) =>
      rows.find((row) => row.key === key)?.visits ?? 0;

    res.json({
      now: here,
      days: Array.from({ length: DAYS }, (_, i) => {
        const date = firstDay.add({ days: i }).toString();
        return { date, visits: visitsFor(perDay, date) };
      }),
      // Whoever got further also passed the steps before.
      steps: Object.fromEntries(
        VISIT_STEPS.map((step, i) => [
          step,
          VISIT_STEPS.slice(i).reduce((sum, later) => sum + visitsFor(perStep, later), 0),
        ]),
      ),
      typicalSeconds: typical?.seconds == null ? null : Math.round(typical.seconds),
      devices: {
        mobile: visitsFor(perDevice, 'mobile'),
        computer: visitsFor(perDevice, 'computer'),
      },
      languages: { en: visitsFor(perLanguage, 'en'), fr: visitsFor(perLanguage, 'fr') },
      sources,
    });
  });

  return router;
}
