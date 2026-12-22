import { useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronDown, Leaf, Moon, Orbit, Paperclip, SlidersHorizontal } from 'lucide-react';
import { api } from '../api';
import { AuthScreen } from './AuthScreen';
import { Dialog, FormatSelect, formats } from './Studio';
import { PdfUpload } from './PdfUpload';

const examples = [
  { label: 'Sleep & memory', Icon: Moon, question: 'How does sleep affect long-term memory formation?' },
  { label: 'Urban forests', Icon: Leaf, question: 'How much do urban forests reduce summer temperatures in cities?' },
  { label: 'Quantum computing', Icon: Orbit, question: 'How do quantum computers simulate molecular interactions?' },
];
const paperTypes: Record<string, string> = {
  experimental: 'Research article', survey: 'Literature review', system: 'System paper', position: 'Position paper',
};
const depths = { quick: 'Quick', standard: 'Standard', deep: 'Deep' };
export type Draft = {
  topic: string; depth: keyof typeof depths; format: string; type: string; attach: boolean;
};
export const emptyDraft: Draft = { topic: '', depth: 'standard', format: 'ieee', type: 'experimental', attach: false };

export function LandingPage({ draft, change, start, signIn, closeSignIn }: {
  draft: Draft; change: (draft: Draft) => void; start?: (id: string) => void;
  signIn: boolean; closeSignIn: () => void;
}) {
  const [dialog, show] = useState<'auth' | 'settings' | 'files' | null>(start && draft.attach ? 'files' : null);
  const [uploads, setUploads] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  const update = (patch: Partial<Draft>) => change({ ...draft, ...patch });
  function close() {
    show(null);
    closeSignIn();
    update({ attach: false });
  }

  async function submit() {
    const topic = draft.topic.trim();
    if (!topic) {
      input.current?.focus();
      setError('Enter a question or choose a topic below.');
      return;
    }
    if (!start) return show('auth');
    if (busy || uploading) return;
    setBusy(true);
    setError('');
    try {
      const { session_id } = await api.startResearchAdvanced({
        topic, uploaded_paper_ids: uploads, strict_mode: true,
        max_debate_rounds: { quick: 0, standard: 1, deep: 2 }[draft.depth],
        depth: draft.depth, paper_type: draft.type, paper_format: draft.format,
      });
      start(session_id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start research.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="hero">
    <h1>What will you <em>explore?</em></h1>
    <p>Find studies, compare findings, and draft a paper with citations.</p>
    <div className="composer">
      <textarea ref={input} maxLength={500} aria-label="Research question" rows={2}
        value={draft.topic} placeholder="Ask a research question or enter a topic…"
        onChange={e => { update({ topic: e.target.value }); setError(''); }}
        onKeyDown={e => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit();
        }}/>
      {draft.topic.length > 440 && <small>{draft.topic.length} / 500</small>}
      <div className="between tools">
        <div className="row">
          <button aria-label="Attach PDFs" title="Attach PDFs" onClick={() => {
            if (!start) update({ attach: true });
            show(start ? 'files' : 'auth');
          }}><Paperclip/><span className="wide">Attach</span>{uploads.length || null}</button>
          <span className="depth">
            <BookOpen/>{depths[draft.depth]}<ChevronDown size={15}/>
            <select aria-label="Research depth" value={draft.depth}
              onChange={e => update({ depth: e.target.value as Draft['depth'] })}>
              {Object.entries(depths).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </span>
          <button aria-label="Paper settings" title="Paper settings" className="icon" onClick={() => show('settings')}>
            <SlidersHorizontal/>
          </button>
        </div>
        <button className="primary" disabled={busy || uploading} onClick={submit}>
          {busy ? 'Starting…' : uploading ? 'Uploading…' : <><span>Start<span className="wide"> research</span></span><ArrowRight/></>}
        </button>
      </div>
    </div>
    {error && <div role="alert">{error}</div>}
    {draft.format !== 'ieee' || draft.type !== 'experimental'
      ? <button className="choice" onClick={() => show('settings')}>{formats[draft.format as keyof typeof formats]} · {paperTypes[draft.type]}</button>
      : !draft.topic && <div className="examples">
        {examples.map(({ label, Icon, question }) => <button key={label} onClick={() => {
          update({ topic: question });
          setError('');
          input.current?.focus();
        }}><Icon/>{label}</button>)}
      </div>}
    {start && <PdfUpload open={dialog === 'files'} close={close} onFilesChange={setUploads} onBusy={setUploading}/>}
    {(signIn || dialog === 'auth') && <Dialog title="Welcome to Delve" close={close}>
      {dialog === 'auth' && <p>Sign in to {draft.attach ? 'attach a PDF' : 'start your research'}.</p>}
      <AuthScreen/>
    </Dialog>}
    {dialog === 'settings' && <Dialog title="Paper settings" close={close}>
      <div className="stack">
        <FormatSelect value={draft.format} change={format => update({ format })}/>
        <label>Paper type
          <select value={draft.type} onChange={e => update({ type: e.target.value })}>
            {Object.entries(paperTypes).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
        <button className="primary" onClick={close}>Done</button>
      </div>
    </Dialog>}
  </section>;
}
