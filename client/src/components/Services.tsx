import styles from './Services.module.css';

const services = [
  {
    name: 'Cooking grates & warming racks',
    detail: 'Scraped and scrubbed to remove burnt-on food, grease and carbon buildup.',
  },
  {
    name: 'Burners',
    detail: 'Surface grease, carbon buildup and loose debris carefully brushed away.',
  },
  {
    name: 'Heat plates',
    detail: 'Scraped and degreased to remove accumulated grease and carbon deposits.',
  },
  {
    name: 'Interior deep cleaning',
    detail: 'Cookbox, interior walls and lid thoroughly cleaned to remove grease, debris and flaking carbon.',
  },
  {
    name: 'Grease tray & drip pan',
    detail: 'Emptied, scraped and degreased to remove accumulated grease and residue.',
  },
  {
    name: 'Exterior cleaning & polishing',
    detail: 'Lid, handles, panels and side shelves cleaned and polished where appropriate.',
  },
];

const otherServices = [
  {
    name: 'Charcoal BBQs',
    detail: 'Charcoal barbecues cleaned inside and out, including egg-style (kamado) models.',
  },
  {
    name: 'Charcoal BBQ gasket replacement',
    detail:
      'For egg-style (kamado) barbecues: worn gasket around the rim removed and replaced with a new one.',
  },
  {
    name: 'Outdoor kitchens',
    detail: 'Complete outdoor kitchen setups cleaned, including the built-in barbecue.',
  },
];

function ServiceList({ items }: { items: typeof services }) {
  return (
    <dl className={styles.list}>
      {items.map(({ name, detail }) => (
        <div key={name} className={styles.item}>
          <dt className={styles.name}>{name}</dt>
          <dd className={styles.detail}>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Services() {
  return (
    <>
      <p className={styles.intro}>Every cleaning covers the whole barbecue, inside and out.</p>
      <ServiceList items={services} />

      <h3 className={styles.subtitle}>Other services</h3>
      <p className={styles.intro}>
        Choose one of these under “Service” in the <a href="#request">request form</a>.
      </p>
      <ServiceList items={otherServices} />
    </>
  );
}
