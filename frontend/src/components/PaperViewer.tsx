import { useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { ArrowUp, Check, Copy, Download, List, FileCode, FileText } from 'lucide-react';
import { api } from '../api';
import type { PaperResult } from '../types';
import { Dialog, FormatSelect, formats } from './Studio';

export function PaperViewer({ sessionId, paper }: { sessionId: string; paper: PaperResult }) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [outline, setOutline] = useState<HTMLElement[]>([]);
  const [exporting, setExporting] = useState(false);
  const initial = paper.paper_format?.toLowerCase() || '';
  const [format, setFormat] = useState(Object.hasOwn(formats, initial) ? initial : 'ieee');
  const article = useRef<HTMLElement>(null);
  const manuscript = paper.final_draft || paper.paper || '';

  async function copy() {
    setError('');
    try {
      await navigator.clipboard.writeText(manuscript);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Unable to copy. Select the paper text and copy it manually.');
    }
  }

  async function download(extension: 'pdf' | 'zip') {
    setBusy(true);
    setError('');
    try {
      const fetchFile = extension === 'pdf' ? api.downloadPaperPdf : api.downloadPaperLatex;
      const blob = await fetchFile(sessionId, format);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      const title = (paper.topic || 'Delve').replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 40);
      link.download = title + '-' + format.toUpperCase() + '.' + extension;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setBusy(false);
    }
  }

  function jump(section: HTMLElement) {
    setOutline([]);
    requestAnimationFrame(() => {
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      section.scrollIntoView();
    });
  }

  if (!manuscript.trim()) return <p role="alert">This session returned an empty paper.</p>;
  return <>
    <div className="between reader-tools">
      <button onClick={() => setOutline([article.current!, ...article.current!.querySelectorAll<HTMLElement>('h1,h2,h3')])}>
        <List/>Outline
      </button>
      <div className="row">
        <button aria-label={copied ? 'Copied' : 'Copy Markdown'} title="Copy Markdown" onClick={copy}>
          {copied ? <Check/> : <Copy/>}<span className="wide">{copied ? 'Copied' : 'Copy'}</span>
        </button>
        <button className="primary" onClick={() => { setError(''); setExporting(true); }}><Download/>Export</button>
      </div>
    </div>
    {error && !exporting && <p role="alert">{error}</p>}
    <article ref={article}>
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}
        components={{ table: ({ children }) => <div className="scroll-table"><table>{children}</table></div> }}>
        {manuscript}
      </ReactMarkdown>
    </article>
    <button onClick={() => jump(article.current!)}><ArrowUp/>Back to top</button>
    {!!outline.length && <Dialog title="Paper outline" close={() => setOutline([])}>
      <nav className="outline-list">{outline.map((heading, i) =>
        <button key={i} onClick={() => jump(heading)}>{i ? heading.textContent : 'Top of paper'}</button>)}</nav>
    </Dialog>}
    {exporting && <Dialog title="Export paper" close={() => setExporting(false)}>
      <div className="stack">
        <FormatSelect value={format} change={setFormat}/>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy} onClick={() => download('pdf')}><FileText/>Download PDF</button>
        <button className="outline" disabled={busy} onClick={() => download('zip')}><FileCode/>Download LaTeX (.zip)</button>
        {busy && <span role="status">Preparing file…</span>}
      </div>
    </Dialog>}
  </>;
}
