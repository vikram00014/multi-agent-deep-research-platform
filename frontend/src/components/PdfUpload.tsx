import { useEffect, useRef, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { Dialog } from './Studio';
import { api } from '../api';
import type { UploadResponse } from '../types';

interface UploadedFile {
  file_id: string;
  filename: string;
  chunks_stored: number;
  status: 'uploading' | 'done' | 'error';
  error?: string;
}

interface PdfUploadProps {
  open: boolean;
  close: () => void;
  onBusy: (busy: boolean) => void;
  onFilesChange: (fileIds: string[]) => void;
}

export function PdfUpload({ open, close, onFilesChange, onBusy }: PdfUploadProps) {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [saved, setSaved] = useState<Array<{ id: string; filename: string; status: string }>>([]);
  const [notice, setNotice] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api.savedDocuments(controller.signal)
      .then(docs => setSaved(current => [...current, ...docs.filter(doc => !current.some(d => d.id === doc.id))]))
      .catch(() => { if (!controller.signal.aborted) setNotice('Could not load saved documents.'); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    onFilesChange(files.filter(file => file.status === 'done').map(file => file.file_id));
    onBusy(files.some(file => file.status === 'uploading') || !!deleting);
  }, [files, deleting, onFilesChange, onBusy]);

  async function deleteSaved(id: string) {
    if (!window.confirm('Permanently delete this PDF and its indexed passages? Existing manuscripts keep their text.')) return;
    setDeleting(id);
    setNotice('');
    try {
      await api.deleteDocument(id);
      setSaved(prev => prev.filter(doc => doc.id !== id));
      setFiles(prev => prev.filter(file => file.file_id !== id));
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setDeleting(null);
    }
  }

  const handleUpload = async (file: File) => {
    const placeholder: UploadedFile = {
      file_id: crypto.randomUUID(),
      filename: file.name,
      chunks_stored: 0,
      status: 'uploading',
    };
    setFiles((current) => [...current, placeholder]);

    try {
      const result: UploadResponse = await api.uploadPdf(file);
      setSaved(prev => [{ id: result.file_id, filename: result.filename, status: 'ready' }, ...prev]);
      setFiles((current) => {
        const updated = current.map((item) =>
          item.file_id === placeholder.file_id ? { ...result, status: 'done' as const } : item,
        );
        return updated;
      });
    } catch (err) {
      setFiles((current) =>
        current.map((item) =>
          item.file_id === placeholder.file_id
            ? { ...item, status: 'error' as const, error: err instanceof Error ? err.message : 'Upload failed' }
            : item,
        ),
      );
    }
  };

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    setNotice(Array.from(fileList).some(f => !/\.pdf$/i.test(f.name)) ? 'Only PDF files can be attached.' : '');
    Array.from(fileList)
      .filter((file) => file.name.toLowerCase().endsWith('.pdf'))
      .forEach((file) => {
        void handleUpload(file);
      });
  };


  const detach = (id: string) => setFiles(items => items.filter(f => f.file_id !== id));
  return <>
    {!open && files.length > 0 && <div className="attached">
      {files.map(f => <button key={f.file_id} disabled={f.status === 'uploading'}
        aria-label={'Remove ' + f.filename} onClick={() => detach(f.file_id)}>
        <span>{f.filename}{f.status === 'error' && ' · Upload failed'}</span><X/>
      </button>)}
    </div>}
    {open && <Dialog title="Attach PDFs" close={close}>
      <div className="stack">
        <input hidden type="file" ref={inputRef} multiple accept=".pdf,application/pdf"
          onChange={e => { handleFiles(e.target.files); e.target.value = ''; }}/>
        <button className={isDragging ? 'drop active' : 'drop'}
          onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={e => { e.preventDefault(); setIsDragging(false); handleFiles(e.dataTransfer.files); }}
          onClick={() => inputRef.current?.click()}><Upload/>Choose or drop PDFs here</button>
        {notice && <div role="alert">{notice}</div>}
        {files.filter(f => f.status !== 'done').map(f =>
          <div key={f.file_id} role="status">{f.filename} · {f.error || 'Uploading…'}
            {f.error && <button onClick={() => detach(f.file_id)}>Dismiss</button>}
          </div>)}
        {!!saved.length && <div>
          <h3>Saved PDFs</h3>
          {saved.map(doc => {
            const checked = files.some(f => f.file_id === doc.id);
            return <div className="between file" key={doc.id}>
              <label className="row"><input type="checkbox" checked={checked} disabled={doc.status !== 'ready' || !!deleting}
                onChange={() => checked ? detach(doc.id) : setFiles(prev => [...prev, {
                  file_id: doc.id, filename: doc.filename, status: 'done', chunks_stored: 0,
                }])}/>{doc.filename}{doc.status !== 'ready' && ' · ' + doc.status}</label>
              <button className="icon danger" disabled={!!deleting} onClick={() => deleteSaved(doc.id)}
                title="Delete saved PDF" aria-label={'Delete ' + doc.filename}><Trash2/></button>
            </div>;
          })}
        </div>}
        <button className="primary" onClick={close}>Done</button>
      </div>
    </Dialog>}
  </>;
}
