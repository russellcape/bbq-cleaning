import { business } from '../../../shared/business.ts';
import styles from './Contact.module.css';

export function Contact() {
  return (
    <dl className={styles.list}>
      <div>
        <dt className={styles.label}>Phone</dt>
        <dd className={styles.value}>
          <a className={styles.phone} href={business.phoneHref}>
            {business.phone}
          </a>
        </dd>
      </div>
      <div>
        <dt className={styles.label}>Hours</dt>
        <dd className={styles.value}>{business.hours}</dd>
      </div>
      <div>
        <dt className={styles.label}>Service area</dt>
        <dd className={styles.value}>{business.serviceArea}</dd>
      </div>
    </dl>
  );
}
