import type { Text } from '../i18n/en.ts';
import { useLanguage } from '../i18n/language.tsx';
import { ServiceIcon } from './ServiceIcon.tsx';
import styles from './Services.module.css';

function ServiceList({ items }: { items: Text['services']['items'] }) {
  return (
    <dl className={styles.list}>
      {items.map(({ icon, name, detail }) => (
        <div key={name} className={styles.item}>
          <dt className={styles.name}>
            <ServiceIcon name={icon} />
            {name}
          </dt>
          <dd className={styles.detail}>{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Services() {
  const { services } = useLanguage().text;

  return (
    <>
      <p className={styles.intro}>{services.intro}</p>
      <ServiceList items={services.items} />

      <h3 className={styles.subtitle}>{services.otherTitle}</h3>
      <p className={styles.intro}>
        {services.chooseBefore}
        <a href="#request">{services.chooseLink}</a>.
      </p>
      <ServiceList items={services.otherItems} />
    </>
  );
}
