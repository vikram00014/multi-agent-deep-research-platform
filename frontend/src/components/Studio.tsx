import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

export const formats = { ieee: 'IEEE', acm: 'ACM', apa: 'APA 7', mla: 'MLA 9' };

export function Brand() {
  return <span className="brand"><img src="/favicon.svg" alt="" width="34" height="34"/>Delve</span>;
}

export function Dialog({ title, close, children, drawer = false }: {
  title: string; close: () => void; children: ReactNode; drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current!;
    modal.showModal();
    modal.querySelector<HTMLInputElement>('input[type="email"]')?.focus();
    return () => modal.close();
  }, []);
  return <dialog className={drawer ? 'drawer' : ''} ref={ref} aria-label={title}
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="dialog-body">
      <header className="between">
        {drawer ? <Brand/> : <h2>{title}</h2>}
        <button className="icon" aria-label="Close" onClick={close}><X/></button>
      </header>
      {children}
    </div>
  </dialog>;
}

export function FormatSelect({ value, change }: { value: string; change: (next: string) => void }) {
  return <label>Paper format
    <select value={value} onChange={e => change(e.target.value)}>
      {Object.entries(formats).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
    </select>
  </label>;
}
