import { business } from '../../../shared/business.ts';
import { useLanguage } from '../i18n/language.tsx';
import { BbqIllustration } from './BbqIllustration.tsx';
import styles from './Hero.module.css';

export function Hero() {
  const { language, text } = useLanguage();

  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <div>
          <h1 className={styles.title}>{business[language].name}</h1>
          <p className={styles.tagline}>{business[language].tagline}</p>
          <div className={styles.actions}>
            <a className={styles.primary} href="#request">
              {text.requestCleaning}
            </a>
            <a className={styles.call} href={business.phoneHref}>
              {text.call(business.phone)}
            </a>
          </div>
        </div>
        <div className={styles.drawing}>
          <BbqIllustration burners={4} bodyWidth={136} scale={1.9} />
        </div>
      </div>
    </section>
  );
}
