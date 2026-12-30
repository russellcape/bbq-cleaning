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
