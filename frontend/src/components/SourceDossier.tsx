import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { PaperResult } from '../types';

function formatSourceName(source: string): string {
  const map: Record<string, string> = {
    openalex: 'OpenAlex',
    crossref: 'Crossref',
    arxiv: 'arXiv',
    tavily: 'Tavily',
    web_tavily: 'Tavily',
    semantic_scholar: 'Semantic Scholar',
    semanticscholar: 'Semantic Scholar',
    github: 'GitHub',
    uploaded_pdf: 'Uploaded PDF',
    custom_pdf: 'Reference PDF',
    vector_store: 'Uploaded Documents',
  };
  const key = source.trim().toLowerCase();
  if (map[key]) return map[key];
  return source.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SourceDossier({ paper }: { paper: PaperResult }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSource, setSelectedSource] = useState<string>('all');
  const [onlyComplete, setOnlyComplete] = useState(false);
  const [viewMode, setViewMode] = useState<'sources' | 'claims'>('sources');

  const bibliography = useMemo(() => {
    return (paper?.bibliography || []).map((item, index) => ({
      index: index + 1,
      paper_id: String(item.paper_id || ''),
      title: String(item.title || 'Untitled Research Paper'),
      authors: String(item.authors || 'Authors not listed'),
      year: String(item.year || 'n.d.'),
      url: /^https?:\/\//i.test(String(item.url || '')) ? String(item.url) : '',
      doi: String(item.doi || ''),
      source: String(item.source || 'academic_index'),
      metadataComplete: Boolean(item.metadata_complete),
      citation_key: String(item.citation_key || ''),
    }));
  }, [paper?.bibliography]);

  const claimEvidenceMap = useMemo(() => {
    return (paper?.claim_to_evidence_map || []).map((c) => ({
      claim: String(c.claim || ''),
      paper_id: String(c.paper_id || ''),
    }));
  }, [paper?.claim_to_evidence_map]);

  const availableSources = useMemo(() => {
    const set = new Set<string>();
    bibliography.forEach((b) => {
      if (b.source) set.add(b.source.toLowerCase());
    });
    return Array.from(set);
  }, [bibliography]);

  const filteredBibliography = useMemo(() => {
    return bibliography.filter((item) => {
      if (onlyComplete && !item.metadataComplete) return false;
      if (selectedSource !== 'all' && item.source.toLowerCase() !== selectedSource.toLowerCase()) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(q);
        const matchesAuthors = item.authors.toLowerCase().includes(q);
        const matchesDoi = item.doi.toLowerCase().includes(q);
        const matchesSource = item.source.toLowerCase().includes(q);
        if (!matchesTitle && !matchesAuthors && !matchesDoi && !matchesSource) return false;
      }
      return true;
    });
  }, [bibliography, searchQuery, selectedSource, onlyComplete]);


  const keys = new Map(bibliography.map(b => [b.citation_key.toLowerCase(), b.index]));
  const sources = viewMode === 'sources';
  return <section className="panel">
    <h1>Sources</h1>
    <div className="switch row">
      <button aria-pressed={sources} onClick={() => setViewMode('sources')}>References ({bibliography.length})</button>
      <button aria-pressed={!sources} onClick={() => setViewMode('claims')}>Cited passages</button>
    </div>
    {sources ? <>
      <div className="filters">
        <input type="search" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
          aria-label="Search references" placeholder="Search title, author or DOI"/>
        <select value={selectedSource} onChange={e => setSelectedSource(e.target.value)} aria-label="Source">
          <option value="all">All sources</option>
          {availableSources.map(src => <option value={src} key={src}>{formatSourceName(src)}</option>)}
        </select>
        <label className="row"><input type="checkbox" checked={onlyComplete}
          onChange={e => setOnlyComplete(e.target.checked)}/>Complete metadata only</label>
      </div>
      {!filteredBibliography.length && <p>No references found.</p>}
      {filteredBibliography.map(b => <div className="reference" key={b.index}>
        <small>[{b.index}] · {formatSourceName(b.source)} · {b.year}</small>
        <h3>{b.url ? <a href={b.url} target="_blank" rel="noopener noreferrer">{b.title} <ExternalLink/></a> : b.title}</h3>
        <p>{b.authors}</p>
        {b.doi && <small>DOI {b.doi}</small>}
      </div>)}
    </> : <>
      <p>Check each passage against its source. A citation alone doesn’t verify a claim.</p>
      {!claimEvidenceMap.length && <p>No linked passages found.</p>}
      {claimEvidenceMap.map((c, i) => {
        const source = bibliography.find(b => b.paper_id === c.paper_id);
        return <div key={i} className="reference">
          <p>{c.claim.replace(/\[@([\w.:-]+)\]/g, (_, key) => '[' + (keys.get(key.toLowerCase()) ?? '?') + ']')}</p>
          {source && <button onClick={() => {
            setViewMode('sources');
            setSearchQuery(source.title);
            setOnlyComplete(false);
            setSelectedSource('all');
            window.scrollTo(0, 0);
          }}>[{source.index}] {source.title}</button>}
        </div>;
      })}
    </>}
  </section>;
}
