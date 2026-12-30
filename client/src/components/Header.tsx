import { business } from '../../../shared/business.ts';
import { sections } from '../sections.ts';
import styles from './Header.module.css';

export function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <a className={styles.name} href="#top">
          {business.name}
        </a>
        <nav aria-label="Main">
          <ul className={styles.links}>
            {sections.map(({ id, title, menuTitle }) => (
              <li key={id}>
                <a className={styles.link} href={`#${id}`}>
                  {menuTitle ?? title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
