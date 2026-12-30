import styles from './HowItWorks.module.css';

const steps = [
  { title: 'Tell us about your BBQ', detail: 'Send a written request, and add a photo if you can.' },
  { title: 'Pick a time', detail: 'Choose an open time on the calendar. We hold it for you.' },
  { title: 'Get your confirmation', detail: 'We review your request and confirm the appointment.' },
  { title: 'We come and clean it', detail: 'We do the work at your home, so there is nothing to move.' },
];

export function HowItWorks() {
  return (
    <ol className={styles.steps}>
      {steps.map(({ title, detail }) => (
        <li key={title} className={styles.step}>
          <h3 className={styles.title}>{title}</h3>
          <p className={styles.detail}>{detail}</p>
        </li>
      ))}
    </ol>
  );
}
