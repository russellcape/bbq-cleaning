import { useLanguage } from '../i18n/language.tsx';
import { BbqIllustration } from './BbqIllustration.tsx';
import styles from './BbqSizes.module.css';

const sizes = [
  { size: 'small', burners: 2, bodyWidth: 90 },
  { size: 'medium', burners: 4, bodyWidth: 136 },
  { size: 'large', burners: 6, bodyWidth: 190 },
] as const;

export function BbqSizes() {
  const { text } = useLanguage();

  return (
    <>
      <ul className={styles.sizes}>
        {sizes.map(({ size, burners, bodyWidth }) => (
          <li key={size}>
            <div className={styles.size}>
              <BbqIllustration burners={burners} bodyWidth={bodyWidth} />
              <h3 className={styles.name}>{text.sizes[size].name}</h3>
              <p className={styles.text}>{text.sizes[size].description}</p>
              <p className={styles.text}>{text.sizes[size].time}</p>
            </div>
          </li>
        ))}
      </ul>
      <p className={styles.note}>{text.sizes.note}</p>
    </>
  );
}
