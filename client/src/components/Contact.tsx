import { business } from '../../../shared/business.ts';
import { useLanguage } from '../i18n/language.tsx';
import styles from './Contact.module.css';

export function Contact() {
  const { language, text } = useLanguage();

  return (
    <dl className={styles.list}>
      <div>
        <dt className={styles.label}>{text.contact.phone}</dt>
        <dd className={styles.value}>
          <a className={styles.phone} href={business.phoneHref}>
            {business.phone}
          </a>
        </dd>
      </div>
      <div>
        <dt className={styles.label}>{text.contact.hours}</dt>
        <dd className={styles.value}>{business[language].hours}</dd>
      </div>
      <div>
        <dt className={styles.label}>{text.contact.serviceArea}</dt>
        <dd className={styles.value}>{business[language].serviceArea}</dd>
      </div>
    </dl>
  );
}
