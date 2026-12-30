import type { ReactNode } from 'react';
import styles from './Field.module.css';

type ControlProps = {
  id: string;
  name: string;
  className: string | undefined;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
};

type Props = {
  name: string;
  label: string;
  optional?: boolean;
  error: string | undefined;
  children: (props: ControlProps) => ReactNode;
};

// Label, control and error message, linked together for screen readers.
export function Field({ name, label, optional = false, error, children }: Props) {
  const id = `request-${name}`;
  const errorId = `${id}-error`;

  return (
    <div>
      <label className={styles.label} htmlFor={id}>
        {label}
        {optional && <span className={styles.optional}> (optional)</span>}
      </label>
      {children({
        id,
        name,
        className: styles.control,
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
      })}
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
    </div>
  );
}
