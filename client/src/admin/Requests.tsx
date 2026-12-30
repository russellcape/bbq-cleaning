import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getRequests,
  RefusedError,
  SignedOutError,
  type ChangeResult,
  type RequestList,
} from './api.ts';
import { groupRequests } from './groupRequests.ts';
import { RequestCard } from './RequestCard.tsx';
import styles from './Requests.module.css';

export function Requests({ onSignedOut }: { onSignedOut: () => void }) {
  const [list, setList] = useState<RequestList>();
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState('');
  const result = useRef<HTMLParagraphElement>(null);

  const refresh = useCallback(async () => {
    try {
      setList(await getRequests());
      setFailed(false);
    } catch (err) {
      if (err instanceof SignedOutError) onSignedOut();
      else setFailed(true);
    }
  }, [onSignedOut]);

  // Makes a change, then shows the latest list. Returns the reason if refused.
  async function change(action: () => Promise<ChangeResult>, message: string) {
    setDone('');
    let refusal: string | undefined;
    let emailed = false;
    try {
      emailed = (await action()).emailed === true;
    } catch (err) {
      if (err instanceof SignedOutError) {
        onSignedOut();
        return undefined;
      }
      if (!(err instanceof RefusedError)) return 'That did not work. Please try again.';
      refusal = err.message;
    }
    await refresh();
    if (!refusal) {
      setDone(emailed ? `${message} We are emailing them now.` : message);
      // The card may have moved to another list, taking the focus with it.
      result.current?.focus({ preventScroll: true });
    }
    return refusal;
  }

  // The message floats over the list, so take it away once it has been read.
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(''), 6000);
    return () => clearTimeout(timer);
  }, [done]);

  // Load now, and again whenever the owner comes back to this tab.
  useEffect(() => {
    const load = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    load();
    document.addEventListener('visibilitychange', load);
    return () => document.removeEventListener('visibilitychange', load);
  }, [refresh]);

  const groups = list && groupRequests(list.requests);
  const sections = groups && [
    {
      title: 'Needs your attention',
      items: groups.attention,
      empty: 'Nothing is waiting for you.',
      open: true,
    },
    { title: 'Upcoming', items: groups.upcoming, empty: 'No confirmed appointments yet.' },
    { title: 'Past and closed', items: groups.closed, empty: 'Nothing here yet.' },
  ];

  return (
    <>
      <button type="button" className={styles.refresh} onClick={refresh}>
        Refresh
      </button>
      {failed && (
        <p role="alert" className={styles.alert}>
          That did not work. Check your connection, then press Refresh.
        </p>
      )}
      {!list && !failed && <p role="status">Loading…</p>}
      {sections?.map(({ title, items, empty, open = false }) => (
        <section key={title} className={styles.section}>
          <h2 className={styles.title}>
            {title} {items.length > 0 && <span className={styles.count}>({items.length})</span>}
          </h2>
          {items.length === 0 && <p className={styles.empty}>{empty}</p>}
          {items.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              timeZone={list!.timeZone}
              startOpen={open}
              onChange={change}
            />
          ))}
        </section>
      ))}
      <p ref={result} role="status" tabIndex={-1} className={styles.done}>
        {done}
      </p>
    </>
  );
}
