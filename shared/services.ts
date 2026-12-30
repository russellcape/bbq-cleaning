export const SERVICES = {
  bbq: 'BBQ cleaning',
  charcoal: 'Charcoal BBQ cleaning',
  gasket: 'Charcoal BBQ gasket replacement',
  outdoor_kitchen: 'Outdoor kitchen cleaning',
} as const;

export type Service = keyof typeof SERVICES;

// Appointment lengths the owner can choose, in minutes.
export const LENGTHS = [60, 120, 180, 240, 300, 360, 420, 480] as const;

export const formatHours = (minutes: number) =>
  minutes === 60 ? '1 hour' : `${minutes / 60} hours`;
