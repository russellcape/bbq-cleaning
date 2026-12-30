import { dayFormatter, LOCALES, type Language } from '../../shared/language.ts';

// Calendar dates are 'YYYY-MM-DD' and months 'YYYY-MM'. They are read as UTC so
// the customer's own time zone can never shift them to another day.
const asUtc = (date: string) => new Date(`${date}T00:00:00Z`);

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = dayFormatter({ ...options, timeZone: 'UTC' });
  return (date: string, language: Language = 'en') => formatter(asUtc(date), language);
};

export const formatDay = format({ weekday: 'long', month: 'long', day: 'numeric' });
export const formatFullDay = format({
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});
const formatMonthOf = format({ month: 'long', year: 'numeric' });
export const formatMonth = (month: string, language: Language) =>
  formatMonthOf(`${month}-01`, language);

// French writes days and months in lower case, except at the start of a line.
export const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const monthOf = (date: string) => date.slice(0, 7);

export function addMonths(month: string, count: number) {
  const date = asUtc(`${month}-01`);
  date.setUTCMonth(date.getUTCMonth() + count);
  return date.toISOString().slice(0, 7);
}

// Rows of seven dates, Sunday first, with null outside the month.
export function weeksOf(month: string): (string | null)[][] {
  const first = asUtc(`${month}-01`);
  const cells: (string | null)[] = Array(first.getUTCDay()).fill(null);
  for (const day = new Date(first); day.getUTCMonth() === first.getUTCMonth(); ) {
    cells.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

export function formatTimeRange(
  start: string,
  minutes: number,
  timeZone: string,
  language: Language = 'en',
) {
  const formatter = new Intl.DateTimeFormat(LOCALES[language], {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  });
  const from = new Date(start);
  const to = new Date(from.getTime() + minutes * 60_000);
  return `${formatter.format(from)} ${language === 'fr' ? 'à' : 'to'} ${formatter.format(to)}`;
}

// For exact moments, such as '2027-01-11T14:00:00.000Z'.
export const formatMoment = (moment: string, timeZone: string) =>
  new Intl.DateTimeFormat('en-CA', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone,
  }).format(new Date(moment));
