export const LANGUAGES = ['en', 'fr'] as const;

export type Language = (typeof LANGUAGES)[number];

// Canadian formats for dates and times. French here is Quebec French.
export const LOCALES: Record<Language, string> = { en: 'en-CA', fr: 'fr-CA' };

// Formats days such as 'lundi 5 juillet'. French says '1er mai', which browsers
// and Node.js write as '1 mai'.
export function dayFormatter(options: Intl.DateTimeFormatOptions) {
  const en = new Intl.DateTimeFormat(LOCALES.en, options);
  const fr = new Intl.DateTimeFormat(LOCALES.fr, options);
  return (date: Date, language: Language) =>
    language === 'fr' ? fr.format(date).replace(/\s1(?=\s)/, '$&er') : en.format(date);
}

// Whole hours are written short: '8 a.m.' or '8 h'.
function formatClock(moment: Date, timeZone: string, language: Language) {
  const hasMinutes = moment.getUTCMinutes() !== 0;
  const text = new Intl.DateTimeFormat(LOCALES[language], {
    hour: 'numeric',
    ...(hasMinutes && { minute: '2-digit' }),
    timeZone,
  }).format(moment);
  return text.replace(/^0(?=\d)/, ''); // French alone gives '08 h'
}

export function formatTimeRange(from: Date, to: Date, timeZone: string, language: Language) {
  const word = language === 'fr' ? 'à' : 'to';
  return `${formatClock(from, timeZone, language)} ${word} ${formatClock(to, timeZone, language)}`;
}

export function formatArrival(from: Date, to: Date, timeZone: string, language: Language) {
  const start = formatClock(from, timeZone, language);
  const end = formatClock(to, timeZone, language);
  return language === 'fr'
    ? `arrivée entre ${start} et ${end}`
    : `arrival between ${start} and ${end}`;
}
