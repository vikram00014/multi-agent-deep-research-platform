import { useState, useEffect } from 'react';
import type { WSMessage, FeedItem, SessionDetail } from '../types';
import { api } from '../api';

function getWebSocketUrl(sessionId: string) {
  const configuredBase = (import.meta.env.VITE_API_BASE || '').replace(/\/$/, '');
  if (configuredBase) {
    const wsBase = configuredBase.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:');
    return `${wsBase}/ws/${sessionId}`;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

  // Dev: connect straight to the backend. Vite's proxy accepts the upgrade from
  // some clients but drops it from the browser, so the feed silently falls back
  // to polling. In production the app is served by the backend itself, so
  // window.location.host is already correct.
  if (import.meta.env.DEV) {
    return `${protocol}//127.0.0.1:8000/ws/${sessionId}`;
  }

  return `${protocol}//${window.location.host}/ws/${sessionId}`;
}

/**
 * Custom hook for WebSocket connection to ResearchAgent backend.
 * Manages connection lifecycle, heartbeats, and message parsing.
 */
export function useWebSocket(sessionId: string | null) {
  const [sessionDetail, setDetail] = useState<SessionDetail | null>(null);
  const [isConnected, setConnected] = useState(false);
  const [feedItems, setFeed] = useState<FeedItem[]>([]);
  const [warning, setWarning] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!sessionId) return;
    const controller = new AbortController();
    const { signal } = controller;
    let socket: WebSocket | undefined;
    let timer: number;
    let closed = false;
    let sequence = 0;
    let checking = false;
    let pending = false;

    function item(msg: WSMessage, timestamp?: string): FeedItem {
      return { id: String(++sequence), timestamp: timestamp ? new Date(timestamp) : new Date(),
        message: msg.message ?? '', type: msg.type, data: msg.data,
        node: typeof msg.data?.node === 'string' ? msg.data.node : undefined };
    }

    async function poll() {
      if (closed || !sessionId) return;
      if (checking) { pending = true; return; }
      checking = true;
      window.clearTimeout(timer);
      try {
        const detail = await api.getSessionDetail(sessionId, signal);
        if (closed) return;
        setDetail(detail);
        setWarning(null);
        if (['complete', 'error', 'cancelled'].includes(detail.status)) {
          closed = true;
          socket?.close();
          setConnected(false);
          return;
        }
        if (!socket) {
          const { timeline } = await api.getTimeline(sessionId, signal);
          if (closed) return;
          setFeed((timeline ?? []).map((event: WSMessage & { timestamp?: string }) => item(event, event.timestamp)));
          const { ticket } = await api.createWebSocketTicket(sessionId, signal);
          if (closed) return;
          socket = new WebSocket(getWebSocketUrl(sessionId));
          socket.onopen = () => { if (!closed) { socket?.send(ticket); setConnected(true); } };
          socket.onclose = () => {
            if (closed) return;
            socket = undefined;
            setConnected(false);
          };
          socket.onmessage = ({ data }) => {
            if (closed) return;
            const msg: WSMessage = JSON.parse(data);
            if (['heartbeat', 'pong', 'connected'].includes(msg.type)) return;
            const entry = item(msg);
            setFeed(prev => [...prev.slice(-699), entry]);
            if (['complete', 'error'].includes(msg.type) || entry.node === 'cancelled') void poll();
          };
        }
      } catch {
        if (!closed) setWarning('Live updates interrupted. Retrying…');
      } finally {
        checking = false;
        if (!closed) timer = window.setTimeout(poll, pending ? 0 : socket?.readyState === WebSocket.OPEN ? 15000 : 5000);
        pending = false;
      }
    }

    setDetail(null);
    setFeed([]);
    setConnected(false);
    void poll();
    return () => {
      closed = true;
      controller.abort();
      window.clearTimeout(timer);
      socket?.close();
    };
  }, [sessionId, revision]);

  return { sessionDetail, isConnected, feedItems, warning, isPollingFallback: !isConnected && !!warning,
    refresh: () => setRevision(value => value + 1) };
}
