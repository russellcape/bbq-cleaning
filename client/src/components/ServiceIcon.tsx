import styles from './ServiceIcon.module.css';

// Line drawings on a 24 by 24 square.
const ICONS = {
  grates: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z M7.5 5v14 M12 5v14 M16.5 5v14',
  burners:
    'M12 3c1 3.5 5.5 5.5 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.5 1 2.2 1.8 2.5C10 8.5 10.5 5.5 12 3z',
  heatPlates: 'M3 20l9-6 9 6 M7 11c-1.5-2 1.5-4 0-6 M12 10c-1.5-2 1.5-4 0-6 M17 11c-1.5-2 1.5-4 0-6',
  interior: 'M4 12h16v3H4z M6 15v4 M10 15v4 M14 15v4 M18 15v4 M7 12c0-4 2-6 5-6s5 2 5 6',
  tray: 'M12 3c2 2.5 3 4 3 5.5a3 3 0 0 1-6 0C9 7 10 5.5 12 3z M3 15h18l-2 5H5z',
  exterior: 'M10 4l1.8 5.2L17 11l-5.2 1.8L10 18l-1.8-5.2L3 11l5.2-1.8z M19 15v5 M16.5 17.5h5',
  charcoal:
    'M6 11.5c0-5 2.5-8.5 6-8.5s6 3.5 6 8.5-2.5 6.5-6 6.5-6-1.5-6-6.5z M4.5 11h15 M9 17.5L7.5 21 M15 17.5l1.5 3.5',
  gasket: 'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z M12 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11z',
  kitchen: 'M2.5 12h19 M4 12v8h16v-8 M12 12v8 M7 12V9a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v3 M10 9h4',
};

export type ServiceIconName = keyof typeof ICONS;

// Decorative: the name beside it says the same.
export function ServiceIcon({ name }: { name: ServiceIconName }) {
  return (
    <svg className={styles.icon} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}
