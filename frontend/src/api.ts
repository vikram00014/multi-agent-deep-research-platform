import { supabase } from './supabase';

export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');

async function parseApiError(resp: Response, fallbackMessage: string): Promise<Error> {
  try {
    const errorJson = await resp.json();
    if (errorJson && typeof errorJson.detail === 'string' && errorJson.detail.trim()) {
      return new Error(errorJson.detail);
    }
  } catch {
    // Ignore JSON parsing failure
  }
  return new Error(resp.statusText || fallbackMessage);
}

async function apiFetch(path: string, init: RequestInit = {}) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Please sign in to continue');
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${session.access_token}`);
  return fetch(`${API_BASE}${path}`, { ...init, headers });
}

/**
 * API client for ResearchAgent backend.
 */
export const api = {
  async startResearchAdvanced(payload: {
    topic: string;
    uploaded_paper_ids?: string[];
    max_debate_rounds?: number;
    strict_mode?: boolean;
    paper_format?: string;
    paper_type?: string;
    depth?: 'quick' | 'standard' | 'deep';
    year_from?: number;
    include_sources?: string[];
    exclude_sources?: string[];
  }) {
    const resp = await apiFetch('/research/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to start research');
    return resp.json();
  },

  /**
   * Get the paper result for a completed session.
   */
  async getPaper(sessionId: string, signal?: AbortSignal) {
    const resp = await apiFetch(`/research/${sessionId}/paper`, { signal });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to get paper');
    return resp.json();
  },

  /**
   * Get session status.
   */
  async getSessionStatus(sessionId: string) {
    const resp = await apiFetch(`/research/${sessionId}/status`);
    if (!resp.ok) throw await parseApiError(resp, 'Failed to get status');
    return resp.json();
  },

  /**
   * Get session timeline feed (persisted server-side).
   */
  async getTimeline(sessionId: string, signal?: AbortSignal) {
    const resp = await apiFetch(`/research/${sessionId}/timeline`, { signal });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to get timeline');
    return resp.json();
  },

  async getSessionDetail(sessionId: string, signal?: AbortSignal) {
    const resp = await apiFetch(`/research/${sessionId}/detail`, { signal });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to get session detail');
    return resp.json();
  },

  async cancelSession(sessionId: string) {
    const resp = await apiFetch(`/research/${sessionId}/cancel`, { method: 'POST' });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to cancel session');
    return resp.json();
  },

  async retrySession(sessionId: string) {
    const resp = await apiFetch(`/research/${sessionId}/retry`, { method: 'POST' });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to retry session');
    return resp.json();
  },

  async deleteSession(sessionId: string) {
    const resp = await apiFetch(`/research/${sessionId}`, { method: 'DELETE' });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to delete session');
    return resp.json();
  },

  async downloadPaperPdf(sessionId: string, format?: string) {
    const query = format ? `?format=${encodeURIComponent(format)}` : '';
    const resp = await apiFetch(`/research/${sessionId}/paper.pdf${query}`);
    if (!resp.ok) throw await parseApiError(resp, 'Failed to download PDF');
    return resp.blob();
  },

  async downloadPaperLatex(sessionId: string, format?: string) {
    const query = format ? `?format=${encodeURIComponent(format)}` : '';
    const resp = await apiFetch(`/research/${sessionId}/latex${query}`);
    if (!resp.ok) throw await parseApiError(resp, 'Failed to download LaTeX archive');
    return resp.blob();
  },

  /**
   * List all sessions.
   */
  async listSessions(limit = 30, signal?: AbortSignal, offset = 0) {
    const resp = await apiFetch(`/research/sessions/list?limit=${limit}&offset=${offset}`, { signal });
    if (!resp.ok) throw await parseApiError(resp, 'Failed to list sessions');
    return resp.json();
  },

  /**
   * Upload a PDF file.
   */
  async savedDocuments(signal: AbortSignal) {
    const resp = await apiFetch('/upload/documents', { signal });
    if (!resp.ok) throw await parseApiError(resp, 'Could not load saved documents');
    return (await resp.json()).documents as Array<{ id: string; filename: string; status: string }>;
  },

  async deleteDocument(id: string) {
    const resp = await apiFetch(`/upload/documents/${id}`, { method: 'DELETE' });
    if (!resp.ok) throw await parseApiError(resp, 'Could not delete document');
  },

  async uploadPdf(file: File) {
    const formData = new FormData();
    formData.append('file', file);

    const resp = await apiFetch('/upload/pdf', {
      method: 'POST',
      body: formData,
    });
    if (!resp.ok) throw await parseApiError(resp, 'Upload failed');
    return resp.json();
  },

  async createWebSocketTicket(sessionId: string, signal?: AbortSignal) {
    const resp = await apiFetch(`/research/${sessionId}/ws-ticket`, { signal, method: 'POST' });
    if (!resp.ok) throw await parseApiError(resp, 'Could not authorize live updates');
    return resp.json() as Promise<{ ticket: string }>;
  },

};
