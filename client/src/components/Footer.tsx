import { business } from '../../../shared/business.ts';
import { useLanguage } from '../i18n/language.tsx';
import styles from './Footer.module.css';

export function Footer() {
  const { language, text } = useLanguage();

  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.name}>{business[language].name}</p>
        <p>
          <a className={styles.phone} href={business.phoneHref}>
            {business.phone}
          </a>
        </p>
        <p>{text.open(business[language].hours)}</p>
      </div>
    </footer>
  );
}
