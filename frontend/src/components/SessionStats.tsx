import type { PaperResult, SessionDetail } from '../types';

export function SessionStats({ detail, paper }: { detail: SessionDetail; paper: PaperResult }) {
  const seconds = Math.floor(detail.elapsed_seconds ?? 0);
  const checks = paper.format_compliance?.checks;
  const counts = Object.entries(paper.source_counts || detail.source_counts || {});
  const metrics = [
    ['Time taken', Math.floor(seconds / 60) + 'm ' + seconds % 60 + 's'],
    ['Model tokens (estimate)', detail.token_estimate?.toLocaleString() ?? '—'],
    ['References', paper.bibliography?.length ?? 0],
    ['Complete references', paper.bibliography?.filter(b => b.metadata_complete).length ?? 0],
    ['Review rounds', paper.debate_rounds ?? 0],
    ['Research gaps', paper.gaps?.length ?? 0],
  ];
  return <section className="panel">
    <h1>Research details</h1>
    <p>{detail.topic}</p>
    <dl>{metrics.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {!!counts.length && <details><summary>Sources by index</summary>
      {counts.map(([name, count]) => <p key={name} className="between">{name.replaceAll('_', ' ')}<strong>{count}</strong></p>)}
    </details>}
    {checks && <details><summary>Format checks</summary>
      {Object.entries(checks).map(([name, ok]) => <p key={name} className="between">
        {name.replaceAll('_', ' ')}<strong>{ok ? 'Pass' : 'Review'}</strong>
      </p>)}
    </details>}
    {!!paper.gaps?.length && <details><summary>Research gaps</summary>
      {paper.gaps.map((g, i) => <div key={i}><h3>{g.title}</h3><p>{g.proposed_direction}</p></div>)}
    </details>}
  </section>;
}
