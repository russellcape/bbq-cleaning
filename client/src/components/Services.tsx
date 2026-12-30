import styles from './Services.module.css';

const services = [
  { name: 'Grates', detail: 'Scraped and scrubbed to remove burnt-on food and grease.' },
  { name: 'Burners', detail: 'Brushed clean, with blocked burner holes cleared.' },
  { name: 'Grease tray', detail: 'Emptied, degreased and put back in place.' },
  { name: 'Inside of the lid', detail: 'Flaking carbon and grease build-up removed.' },
  { name: 'Exterior polish', detail: 'Lid, panels and side shelves wiped down and polished.' },
];

export function Services() {
  return (
    <>
      <p className={styles.intro}>Every cleaning covers the whole barbecue, inside and out.</p>
      <dl className={styles.list}>
        {services.map(({ name, detail }) => (
          <div key={name} className={styles.item}>
            <dt className={styles.name}>{name}</dt>
            <dd className={styles.detail}>{detail}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
