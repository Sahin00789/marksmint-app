import React, { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useConnectionStore } from '../stores/connection.store.js';
import { useAuthStore } from '../stores/auth.store.js';
import { invalidateLiveQueries } from '../services/cache/cache-policy.js';
import { apiUrl } from '../config/api.js';

const HEALTH_INTERVAL_MS = 10_000;
const REQUEST_TIMEOUT_MS = 3_000;
const MAX_RECONNECT_DELAY_MS = 10_000;
const PING_INTERVAL_MS = 15_000;
const PONG_TIMEOUT_MS = 45_000;

type StatusFrame = { type?: unknown; status?: unknown };

async function fetchStatus(url: string, allowedStatus?: number): Promise<Response> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok && response.status !== allowedStatus) {
      throw new Error(`Health check failed: ${response.status}`);
    }
    // A static host's SPA fallback can answer with index.html and HTTP 200.
    // Only a JSON response can honestly represent an API health check.
    if (!(response.headers.get('content-type') ?? '').includes('application/json')) {
      throw new Error('Health check did not return JSON');
    }
    return response;
  } finally {
    window.clearTimeout(timeout);
  }
}

function websocketUrl(): string {
  const statusPath = apiUrl('/status/ws');
  if (/^https?:\/\//i.test(statusPath)) {
    const url = new URL(statusPath);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return url.toString();
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}${statusPath}`;
}

export const ConnectionStatusProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const queryClient = useQueryClient();
  // Wait for the session bootstrap before firing health checks and the
  // WebSocket. Both are non-critical, and running them alongside the auth
  // request makes the first load compete for bandwidth and connections.
  const isInitialized = useAuthStore((state) => state.isInitialized);

  useEffect(() => {
    if (!isInitialized) return;

    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let pingTimer: number | undefined;
    let reconnectDelay = 1_000;
    let lastServerMessageAt = 0;
    let serverWasOffline = false;
    let realtimeWasDisconnected = false;

    const stopHeartbeat = () => {
      if (pingTimer !== undefined) window.clearInterval(pingTimer);
      pingTimer = undefined;
    };

    const startHeartbeat = () => {
      stopHeartbeat();
      lastServerMessageAt = Date.now();
      pingTimer = window.setInterval(() => {
        if (!socket || socket.readyState !== WebSocket.OPEN) return;
        if (Date.now() - lastServerMessageAt > PONG_TIMEOUT_MS) {
          // A silent socket is a dead socket; close() drives the normal reconnect.
          socket.close();
          return;
        }
        socket.send('ping');
      }, PING_INTERVAL_MS);
    };

    const refreshAfterReconnect = () => {
      if (!realtimeWasDisconnected) return;
      realtimeWasDisconnected = false;
      void invalidateLiveQueries(queryClient);
    };

    const checkHealth = async () => {
      if (document.hidden) return;
      try {
        const health = await fetchStatus(apiUrl('/health'));
        if (!health.ok) throw new Error(`Health check failed: ${health.status}`);

        useConnectionStore.getState().setStatus({
          server: 'online',
          lastCheckedAt: Date.now(),
        });
        if (serverWasOffline) {
          serverWasOffline = false;
          void invalidateLiveQueries(queryClient);
        }

        try {
          // 503 is a valid readiness answer: the API is up but PostgreSQL is not.
          const ready = await fetchStatus(apiUrl('/health/ready'), 503);
          useConnectionStore.getState().setStatus({
            database: ready.status === 200 ? 'connected' : 'unavailable',
          });
        } catch {
          useConnectionStore.getState().setStatus({ database: 'unknown' });
        }
      } catch {
        serverWasOffline = true;
        useConnectionStore.getState().setStatus({
          server: 'offline',
          database: 'unknown',
          lastCheckedAt: Date.now(),
        });
      }
    };

    const connect = () => {
      if (disposed) return;

      useConnectionStore.getState().setStatus({ realtime: 'connecting' });
      socket = new WebSocket(websocketUrl());

      socket.onopen = () => {
        reconnectDelay = 1_000;
        lastServerMessageAt = Date.now();
        useConnectionStore.getState().setStatus({ realtime: 'connected' });
        startHeartbeat();
      };

      // The server sends a `status` frame on connect and a `pong` for each ping.
      // Both are application-level proof that the channel is actually alive.
      socket.onmessage = (event: MessageEvent) => {
        if (typeof event.data !== 'string') return;
        let frame: StatusFrame;
        try {
          frame = JSON.parse(event.data) as StatusFrame;
        } catch {
          return;
        }
        if (frame.type !== 'status' && frame.type !== 'pong') return;
        if (frame.type === 'status' && frame.status !== 'connected') {
          useConnectionStore.getState().setStatus({ realtime: 'disconnected' });
          return;
        }
        lastServerMessageAt = Date.now();
        useConnectionStore.getState().setStatus({ realtime: 'connected' });
        refreshAfterReconnect();
      };

      // The reconnect is driven by onclose, which always follows a failed handshake.
      socket.onerror = () => {
        realtimeWasDisconnected = true;
        stopHeartbeat();
        useConnectionStore.getState().setStatus({ realtime: 'disconnected' });
      };

      // A failed handshake always fires `close` on its own. Calling close()
      // while CONNECTING only produces a misleading console warning.
      socket.onclose = () => {
        stopHeartbeat();
        if (disposed) return;
        realtimeWasDisconnected = true;
        useConnectionStore.getState().setStatus({ realtime: 'disconnected' });
        if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(() => {
          connect();
        }, reconnectDelay);
        reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_DELAY_MS);
      };
    };

    const ensureSocket = () => {
      if (
        socket &&
        (socket.readyState === WebSocket.CONNECTING || socket.readyState === WebSocket.OPEN)
      ) {
        return;
      }
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      connect();
    };

    const handleOnline = () => {
      // Background tabs throttle intervals; don't treat that pause as a dead socket.
      lastServerMessageAt = Date.now();
      void checkHealth();
      ensureSocket();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) return;
      lastServerMessageAt = Date.now();
      void checkHealth();
      ensureSocket();
    };

    void checkHealth();
    connect();

    const interval = window.setInterval(() => void checkHealth(), HEALTH_INTERVAL_MS);
    window.addEventListener('online', handleOnline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      stopHeartbeat();
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      window.removeEventListener('online', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      const current = socket;
      if (current) {
        current.onopen = null;
        current.onmessage = null;
        current.onerror = null;
        current.onclose = null;
        if (current.readyState === WebSocket.OPEN) {
          current.close();
        } else if (current.readyState === WebSocket.CONNECTING) {
          // StrictMode tears the effect down before the handshake finishes.
          // Closing a CONNECTING socket logs "closed before the connection is
          // established", so wait for it to open and close it quietly then.
          current.addEventListener('open', () => current.close(), { once: true });
        }
      }
    };
  }, [queryClient]);

  return <>{children}</>;
};
