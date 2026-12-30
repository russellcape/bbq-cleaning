import styles from './App.module.css';
import { business } from './business.ts';
import { ServerStatus } from './components/ServerStatus.tsx';

export function App() {
  return (
    <main className={styles.page}>
      <section className={styles.hero}>
        <h1 className={styles.title}>{business.name}</h1>
        <p className={styles.tagline}>{business.tagline}</p>
        <a className={styles.call} href={business.phoneHref}>
          Call {business.phone}
        </a>
      </section>
      <ServerStatus />
    </main>
  );
}
