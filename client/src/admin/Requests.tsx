import { useCallback, useEffect, useState } from 'react';
import { getRequests, setHandled, SignedOutError, type RequestList } from './api.ts';
import { groupRequests } from './groupRequests.ts';
import { RequestCard } from './RequestCard.tsx';
import styles from './Requests.module.css';

export function Requests({ onSignedOut }: { onSignedOut: () => void }) {
  const [list, setList] = useState<RequestList>();
  const [failed, setFailed] = useState(false);

  // Runs an action, then shows the latest list.
  const refreshAfter = useCallback(
    async (action?: () => Promise<unknown>) => {
      try {
        await action?.();
        setList(await getRequests());
        setFailed(false);
      } catch (err) {
        if (err instanceof SignedOutError) onSignedOut();
        else setFailed(true);
      }
    },
    [onSignedOut],
  );

  // Load now, and again whenever the owner comes back to this tab.
  useEffect(() => {
    const load = () => {
      if (document.visibilityState === 'visible') void refreshAfter();
    };
    load();
    document.addEventListener('visibilitychange', load);
    return () => document.removeEventListener('visibilitychange', load);
  }, [refreshAfter]);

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
      <button type="button" className={styles.refresh} onClick={() => refreshAfter()}>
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
              onHandled={(handled) => refreshAfter(() => setHandled(request.id, handled))}
            />
          ))}
        </section>
      ))}
    </>
  );
}
