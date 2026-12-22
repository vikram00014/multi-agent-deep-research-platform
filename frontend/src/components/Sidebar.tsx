import { useEffect, useState } from 'react';
import { LogOut, Plus, Trash2 } from 'lucide-react';
import { api } from '../api';
import { supabase } from '../supabase';
import type { Session } from '../types';

interface SidebarProps {
  status?: string;
  email?: string;
  currentSessionId: string | null;
  onSelectSession: (sessionId: string | null) => void;
  onNewSession: () => void;
}

function relativeTime(value?: string) {
  if (!value) return '';
  const seconds = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60)  return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60)  return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)    return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function Sidebar({ status, email, currentSessionId, onSelectSession, onNewSession }: SidebarProps) {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [more, setMore] = useState(false);
  const [loading, setLoading]   = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError]           = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    const load = async () => {
      try {
        const data = await api.listSessions(30, controller.signal, (page - 1) * 30);
        if (controller.signal.aborted) return;
        if (page > 1 && data.sessions.length === 0) {
          setPage(page - 1);
          return;
        }
        setSessions(data.sessions);
        setMore(data.has_more);
        setError(null);
        if (data.sessions.some((s: Session) => ['queued', 'running'].includes(s.status))) {
          timer = window.setTimeout(load, 15000);
        }
      } catch {
        if (!controller.signal.aborted) setError('Could not load sessions');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [currentSessionId, status, page, revision]);

  const handleDelete = async (sessionId: string) => {
    if (!window.confirm('Delete this research session and its manuscript? Uploaded PDFs are managed separately.')) return;
    setDeletingId(sessionId);
    setError(null);
    try {
      await api.deleteSession(sessionId);
      if (currentSessionId === sessionId) onNewSession();
      setRevision(value => value + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeletingId(null);
    }
  };


  const [filter, setFilter] = useState('');
  const results = sessions.filter(s => s.topic.toLowerCase().includes(filter.trim().toLowerCase()));
  return <div className="history">
    <button className="primary" onClick={onNewSession}><Plus/>New research</button>
    <h2>History</h2>
    {(sessions.length > 5 || filter) && <input type="search" placeholder="Filter this page" aria-label="Filter this page"
      value={filter} onChange={e => setFilter(e.target.value)}/>}
    {error && <div role="alert">{error} <button onClick={() => setRevision(r => r + 1)}>Retry</button></div>}
    <nav aria-label="Research history">
      {!results.length && !error && <p>{loading ? 'Loading…' : filter ? 'No matches' : 'No previous research'}</p>}
      {results.map(s => <div className={'record' + (s.session_id === currentSessionId ? ' selected' : '')} key={s.session_id}>
        <button className="record-link" aria-current={s.session_id === currentSessionId || undefined}
          onClick={() => onSelectSession(s.session_id)}>
          <span>{s.topic}</span><small>{s.status} · {relativeTime(s.updated_at)}</small>
        </button>
        <button className="icon danger" aria-label={'Delete research on ' + s.topic} disabled={!!deletingId}
          onClick={() => handleDelete(s.session_id)}><Trash2/></button>
      </div>)}
    </nav>
    {(more || page > 1) && <div className="between">
      <button disabled={page <= 1} onClick={() => { setFilter(''); setPage(page - 1); }}>Previous</button>
      <button disabled={!more} onClick={() => { setFilter(''); setPage(page + 1); }}>Next</button>
    </div>}
    <footer><small>{email}</small>
      <button onClick={async () => {
        const { error } = await supabase.auth.signOut();
        if (error) setError(error.message);
      }}><LogOut/>Sign out</button>
    </footer>
  </div>;
}
