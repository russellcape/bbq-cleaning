import styles from './BbqIllustration.module.css';

type Props = { burners: number; bodyWidth: number; scale?: number };

const UNITS_PER_REM = 16.25;
const SHELF = 28;

// Decorative drawing: the text beside it gives the same information.
export function BbqIllustration({ burners, bodyWidth, scale = 1 }: Props) {
  const width = bodyWidth + SHELF * 2;
  const left = SHELF;
  const right = left + bodyWidth;
  const middle = left + bodyWidth / 2;
  const knobGap = bodyWidth / burners;

  return (
    <svg
      className={styles.drawing}
      style={{ width: `${(width / UNITS_PER_REM) * scale}rem` }}
      viewBox={`0 0 ${width} 164`}
      aria-hidden="true"
    >
      <path
        className={styles.dark}
        d={`M${left} 72 V50 Q${left} 18 ${left + 32} 18 H${right - 32} Q${right} 18 ${right} 50 V72 Z`}
      />
      <rect className={styles.light} x={left + 16} y={54} width={bodyWidth - 32} height={5} rx={2.5} />
      <circle className={styles.light} cx={middle} cy={36} r={6} />

      <rect className={styles.mid} x={left - SHELF} y={76} width={bodyWidth + SHELF * 2} height={7} rx={2} />
      <rect className={styles.mid} x={left} y={76} width={bodyWidth} height={24} />
      {Array.from({ length: burners }, (_, i) => (
        <circle key={i} className={styles.light} cx={left + knobGap * (i + 0.5)} cy={90} r={5} />
      ))}

      <rect className={styles.dark} x={left + 4} y={100} width={bodyWidth - 8} height={52} />
      <path className={styles.line} d={`M${middle} 104 V148 M${middle - 7} 116 V134 M${middle + 7} 116 V134`} />
      <circle className={styles.mid} cx={left + 14} cy={156} r={8} />
      <circle className={styles.mid} cx={right - 14} cy={156} r={8} />
    </svg>
  );
}
