import type { ComponentProps } from 'react';
import styles from './Select.module.css';

// A normal select with our own arrow. The box itself is styled through className.
export function Select({ className = '', ...props }: ComponentProps<'select'>) {
  return <select {...props} className={`${styles.select} ${className}`} />;
}
