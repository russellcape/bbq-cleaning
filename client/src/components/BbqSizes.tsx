import { BbqIllustration } from './BbqIllustration.tsx';
import styles from './BbqSizes.module.css';

const sizes = [
  { name: 'Small', description: '1 or 2 burners', hours: 2, burners: 2, bodyWidth: 90 },
  { name: 'Medium', description: '3 or 4 burners', hours: 3, burners: 4, bodyWidth: 136 },
  { name: 'Large', description: '5 or more burners, or built-in', hours: 4, burners: 6, bodyWidth: 190 },
];

export function BbqSizes() {
  return (
    <>
      <ul className={styles.sizes}>
        {sizes.map(({ name, description, hours, burners, bodyWidth }) => (
          <li key={name}>
            <BbqIllustration burners={burners} bodyWidth={bodyWidth} />
            <h3 className={styles.name}>{name}</h3>
            <p className={styles.text}>{description}</p>
            <p className={styles.text}>About {hours} hours</p>
          </li>
        ))}
      </ul>
      <p className={styles.note}>
        A very dirty small or medium barbecue can take up to an hour longer.
      </p>
    </>
  );
}
