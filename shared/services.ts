import type { Language } from './language.ts';

export type Service = 'bbq' | 'charcoal' | 'gasket' | 'outdoor_kitchen';

export const SERVICES: Record<Language, Record<Service, string>> = {
  en: {
    bbq: 'BBQ cleaning',
    charcoal: 'Charcoal BBQ cleaning',
    gasket: 'Charcoal BBQ gasket replacement',
    outdoor_kitchen: 'Outdoor kitchen cleaning',
  },
  fr: {
    bbq: 'Nettoyage de BBQ',
    charcoal: 'Nettoyage de BBQ au charbon de bois',
    gasket: 'Remplacement du joint d’un BBQ au charbon de bois',
    outdoor_kitchen: 'Nettoyage de cuisine extérieure',
  },
};

// Appointment lengths the owner can choose, in minutes.
export const LENGTHS = [60, 120, 180, 240, 300, 360, 420, 480] as const;

export function formatHours(minutes: number, language: Language = 'en') {
  const unit = language === 'fr' ? 'heure' : 'hour';
  return minutes === 60 ? `1 ${unit}` : `${minutes / 60} ${unit}s`;
}
