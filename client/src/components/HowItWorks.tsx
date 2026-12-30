import { useLanguage } from '../i18n/language.tsx';
import styles from './HowItWorks.module.css';

export function HowItWorks() {
  const { text } = useLanguage();

  return (
    <ol className={styles.steps}>
      {text.steps.map(({ title, detail }) => (
        <li key={title} className={styles.step}>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.detail}>{detail}</p>
        </li>
      ))}
    </ol>
  );
}
