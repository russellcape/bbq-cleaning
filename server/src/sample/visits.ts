import type { visits } from '../db/schema.ts';

// Browsers make up random ids, which never start like this.
export const SAMPLE_VISIT_PREFIX = '00000000-0000-4000-8000-';

const VISITS = 160;
const DAYS = 29;
const SOURCES = [null, null, null, 'google.com', 'google.com', 'google.com', 'facebook.com', 'kijiji.ca'];

// Looks random, but gives the same visits every time.
const scatter = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;
  return value - Math.floor(value);
};

export const sampleVisits = (now: Date): (typeof visits.$inferInsert)[] =>
  Array.from({ length: VISITS }, (_, i) => {
    const pick = (n: number) => scatter(i * 7 + n);
    const progress = pick(1);
    const step =
      progress < 0.06 ? 'sent' : progress < 0.18 ? 'form_started' : progress < 0.5 ? 'form_seen' : 'visited';
    const seconds = Math.round(10 + pick(2) * (step === 'visited' ? 60 : 400));
    // More visits lately, and all of them over by now.
    const minutesAgo = 10 + pick(3) ** 1.3 * DAYS * 24 * 60;
    const createdAt = new Date(now.getTime() - minutesAgo * 60_000);
    return {
      id: SAMPLE_VISIT_PREFIX + String(i).padStart(12, '0'),
      language: pick(4) < 0.6 ? 'fr' : 'en',
      device: pick(5) < 0.65 ? 'mobile' : 'computer',
      source: SOURCES[Math.floor(pick(6) * SOURCES.length)]!,
      step,
      createdAt,
      lastSeenAt: new Date(createdAt.getTime() + seconds * 1000),
    };
  });
