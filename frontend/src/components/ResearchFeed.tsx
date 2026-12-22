import { useEffect, useState } from 'react';
import type { FeedItem, SessionDetail } from '../types';

const steps = [
  ['planner', 'Planning the search'], ['retrieval', 'Finding sources'],
  ['summarizer', 'Reading papers'], ['proposer', 'Reviewing findings'],
  ['cross_paper', 'Comparing studies'], ['gap_analysis', 'Identifying gaps'],
  ['paper_architect', 'Writing your draft'],
];

export function ResearchFeed({ items, connected, detail }: {
  items: FeedItem[]; connected: boolean; detail: SessionDetail;
}) {
  const stopped = ['cancelled', 'error'].includes(detail.status);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (stopped) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [stopped]);

  const node = [...items].reverse().find(item => item.node)?.node || detail.current_step;
  const step = steps.findIndex(([key]) => key === (node === 'critic' ? 'proposer' : node));
  const elapsed = detail.started_at ? Math.max(0, Math.floor((now - Date.parse(detail.started_at)) / 1000)) : detail.elapsed_seconds;
  const events = items.filter(item => item.message || item.data?.title).reverse();
  const message = (event: FeedItem) => event.message || String(event.data?.title);
  const title = stopped ? (detail.status === 'cancelled' ? 'Research cancelled' : 'Research failed')
    : steps[step]?.[1] || (detail.status === 'queued' ? 'In queue' : 'Starting research');

  return <>
    <small>{detail.topic}</small>
    <h1 role="status">{title}</h1>
    {stopped ? detail.status === 'error' && <p role="alert">{detail.error || 'Please try again.'}</p> :
      <>
        <progress aria-label="Research stage" max={steps.length} value={step >= 0 ? step + 1 : undefined}/>
        <div className="between">
          <small>{connected ? 'Live' : 'Checking progress'}</small>
          {elapsed != null && Number.isFinite(elapsed) && <small>{Math.floor(elapsed / 60)}m {elapsed % 60}s</small>}
        </div>
        {!!events.length && <p>{message(events[0])}</p>}
        {events.length > 1 && <details>
          <summary>Earlier activity</summary>
          {events.slice(1).map(e => <p key={e.id}><small>{e.timestamp.toLocaleTimeString()}</small> {message(e)}</p>)}
        </details>}
      </>}
  </>;
}
