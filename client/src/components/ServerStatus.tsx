import { useEffect, useState } from 'react';
import styles from './ServerStatus.module.css';

const messages = {
  checking: 'Checking the server…',
  ok: 'Server and database connected',
  error: 'Cannot reach the server or database',
};

// Temporary development check: remove in Phase 2.
export function ServerStatus() {
  const [status, setStatus] = useState<keyof typeof messages>('checking');

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/health', { signal: controller.signal })
      .then((res) => setStatus(res.ok ? 'ok' : 'error'))
      .catch(() => {
        if (!controller.signal.aborted) setStatus('error');
      });
    return () => controller.abort();
  }, []);

  return (
    <p className={styles.status} data-status={status} role="status">
      {messages[status]}
    </p>
  );
}
