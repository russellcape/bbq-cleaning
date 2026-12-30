import { business } from '../../../shared/business.ts';
import styles from './Footer.module.css';

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.name}>{business.name}</p>
        <p>
          <a className={styles.phone} href={business.phoneHref}>
            {business.phone}
          </a>
        </p>
        <p>Open {business.hours}</p>
      </div>
    </footer>
  );
}
