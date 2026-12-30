import { business } from '../business.ts';
import styles from './Hero.module.css';

export function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.inner}>
        <h1 className={styles.title}>{business.name}</h1>
        <p className={styles.tagline}>{business.tagline}</p>
        <a className={styles.call} href={business.phoneHref}>
          Call {business.phone}
        </a>
      </div>
    </section>
  );
}
