import type { SchoolSummary, UserSummary } from '../types/auth.js';

const AUTH_CHANNEL_NAME = 'marksmint:auth';
const REFRESH_LOCK_NAME = 'marksmint-auth-refresh';

export type AuthSyncMessage =
  | {
      type: 'AUTH';
      accessToken: string;
      csrfToken: string;
      user: UserSummary;
      school: SchoolSummary;
    }
  | {
      type: 'TOKENS';
      accessToken: string;
      csrfToken: string;
    }
  | {
      type: 'LOGOUT';
    };

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!channel) {
    channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
  }
  return channel;
}

function post(message: AuthSyncMessage): void {
  try {
    getChannel()?.postMessage(message);
  } catch {
    // Ignore closed/unavailable BroadcastChannel instances.
  }
}

export function broadcastAuth(data: {
  accessToken: string;
  csrfToken: string;
  user: UserSummary;
  school: SchoolSummary;
}): void {
  post({ type: 'AUTH', ...data });
}

export function broadcastTokens(accessToken: string, csrfToken: string): void {
  post({ type: 'TOKENS', accessToken, csrfToken });
}

export function broadcastLogout(): void {
  post({ type: 'LOGOUT' });
}

export function subscribeAuthSync(handlers: {
  onAuth: (data: Extract<AuthSyncMessage, { type: 'AUTH' }>) => void;
  onTokens: (data: Extract<AuthSyncMessage, { type: 'TOKENS' }>) => void;
  onLogout: () => void;
}): () => void {
  const ch = getChannel();
  if (!ch) return () => undefined;

  const listener = (event: MessageEvent<AuthSyncMessage>) => {
    const msg = event.data;
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'AUTH') handlers.onAuth(msg);
    else if (msg.type === 'TOKENS') handlers.onTokens(msg);
    else if (msg.type === 'LOGOUT') handlers.onLogout();
  };

  ch.addEventListener('message', listener);
  return () => ch.removeEventListener('message', listener);
}

/**
 * Serializes refresh/bootstrap requests across browser tabs sharing the same
 * device session row so one tab's token rotation does not invalidate another's.
 */
export async function withRefreshLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request(REFRESH_LOCK_NAME, fn);
  }
  return fn();
}

/**
 * Yields one macrotask so any BroadcastChannel token update posted by a tab
 * that just released the refresh lock is applied to the local store first.
 */
export function yieldForAuthSync(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
