import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { Menu, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
import { Sidebar } from './components/Sidebar';
import { ResearchFeed } from './components/ResearchFeed';
import { PaperViewer } from './components/PaperViewer';
import { SourceDossier } from './components/SourceDossier';
import { LandingPage, emptyDraft, type Draft } from './components/LandingPage';
import { Brand, Dialog } from './components/Studio';
import { SessionStats } from './components/SessionStats';
import { useWebSocket } from './hooks/useWebSocket';
import { api } from './api';
import { supabase } from './supabase';
import type { SessionDetail, PaperResult } from './types';

export default function App() {
  const [session, setSession] = useState<Session | null>();
  const [guest, setGuest] = useState(emptyDraft);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') setGuest(emptyDraft);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <main className="loading"><Brand/></main>;
  return <Workspace key={session?.user.id ?? 'guest'} session={session} initial={guest} saveGuest={setGuest}/>;
}

function Workspace({ session, initial, saveGuest }: {
  session: Session | null; initial: Draft; saveGuest: (draft: Draft) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [id, setId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [collapsed, collapse] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 940px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 940px)');
    function resize() {
      setCompact(media.matches);
      if (!media.matches) setDrawer(false);
    }
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  const [guide, setGuide] = useState(false);
  const [auth, setAuth] = useState(false);
  const [status, setStatus] = useState<string>();
  useEffect(() => { if (session) saveGuest(emptyDraft); }, [session, saveGuest]);

  function select(next: string | null) {
    setDrawer(false);
    if (id !== next || !next) {
      setDraft(emptyDraft);
      setVersion(v => v + 1);
      setStatus(undefined);
      setId(next);
      window.scrollTo(0, 0);
    }
  }
  const history = <Sidebar currentSessionId={id} onSelectSession={select}
    status={status} onNewSession={() => select(null)} email={session?.user.email}/>;

  return <div className="workspace">
    {session && !compact && !collapsed && <aside>
      <div className="between"><Brand/>
        <button className="icon" aria-label="Hide history" onClick={() => collapse(true)}><PanelLeftClose/></button>
      </div>
      {history}
    </aside>}
    {drawer && <Dialog drawer title="Research history" close={() => setDrawer(false)}>{history}</Dialog>}
    <main className={id ? 'desk' : 'home'}>
      <header className="bar between">
        <div className="row">
          {session && <button className="icon mobile" aria-label="Open history" onClick={() => setDrawer(true)}><Menu/></button>}
          {session && collapsed && <button className="icon desktop" aria-label="Show history" onClick={() => collapse(false)}><PanelLeftOpen/></button>}
          {(!session || compact || collapsed) && <Brand/>}
        </div>
        <div className="row">
          {!id && <button onClick={() => setGuide(true)}>How it works</button>}
          {!session && <button className="primary" onClick={() => setAuth(true)}>Sign in</button>}
          {id && (compact || collapsed) && <button className="outline" onClick={() => select(null)}><Plus/>New research</button>}
        </div>
      </header>
      {id ? <ResearchSession key={id} id={id} onStatus={setStatus}/> :
        <LandingPage key={version} draft={session ? draft : initial} change={session ? setDraft : saveGuest}
          start={session ? select : undefined} signIn={auth} closeSignIn={() => setAuth(false)}/>}
      {guide && <Dialog title="How Delve works" close={() => setGuide(false)}>
        <ol className="guide stack">
          <li><strong>Ask a question</strong>Choose a topic and attach any PDFs you want to include.</li>
          <li><strong>Set the depth</strong>Quick skips review. Standard adds one review round and Deep adds two.</li>
          <li><strong>Review the draft</strong>Check the AI’s claims against the sources, then export a PDF or LaTeX file.</li>
        </ol>
        <button className="primary" onClick={() => setGuide(false)}>Got it</button>
      </Dialog>}
    </main>
  </div>;
}

function ResearchSession({ id, onStatus }: { id: string; onStatus: (status?: string) => void }) {
  const { sessionDetail, feedItems, isConnected, warning, refresh } = useWebSocket(id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => onStatus(sessionDetail?.status), [sessionDetail?.status, onStatus]);

  async function act(action: 'retry' | 'cancel') {
    setError('');
    setBusy(true);
    try {
      if (action === 'retry') await api.retrySession(id);
      else await api.cancelSession(id);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!sessionDetail) return <p className="loading" role="status">{warning || 'Opening research…'}</p>;
  if (sessionDetail.status === 'complete') return <Results detail={sessionDetail} id={id}/>;
  const stopped = ['error', 'cancelled'].includes(sessionDetail.status);
  return <section className="run">
    <ResearchFeed detail={sessionDetail} items={feedItems} connected={isConnected}/>
    {warning && !stopped && <p role="status">{warning}</p>}
    {error && <p role="alert">{error}</p>}
    <button className={stopped ? 'primary' : 'outline danger'} disabled={busy}
      onClick={() => act(stopped ? 'retry' : 'cancel')}>{stopped ? 'Retry research' : 'Cancel research'}</button>
  </section>;
}

function Results({ id, detail }: { id: string; detail: SessionDetail }) {
  const [paper, setPaper] = useState<PaperResult>();
  const [error, setError] = useState(false);
  const [tab, setTab] = useState('Paper');
  useEffect(() => {
    if (error) return;
    const controller = new AbortController();
    api.getPaper(id, controller.signal).then(setPaper).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [id, error]);
  if (error) return <p className="loading" role="alert">Could not load the paper. <button onClick={() => setError(false)}>Retry</button></p>;
  if (!paper) return <p className="loading" role="status">Opening paper…</p>;
  return <div className="results">
    <nav aria-label="Research views" className="tabs">
      {['Paper', 'Sources', 'Details'].map(t => <button key={t} aria-pressed={tab === t}
        onClick={() => setTab(t)}>{t}</button>)}
    </nav>
    {tab === 'Paper' && <PaperViewer paper={paper} sessionId={id}/>}
    {tab === 'Sources' && <SourceDossier paper={paper}/>}
    {tab === 'Details' && <SessionStats detail={detail} paper={paper}/>}
  </div>;
}
