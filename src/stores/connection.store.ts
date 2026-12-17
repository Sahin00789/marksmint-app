import { create } from 'zustand';
import type { ApiErrorKind } from '../utils/api-error.js';

export type ServerStatus = 'checking' | 'online' | 'offline';
export type DatabaseStatus = 'checking' | 'connected' | 'unavailable' | 'unknown';
export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';

/** Infrastructure problems seen on real API calls, not just the health poll. */
export interface ApiProblem {
  kind: Exclude<ApiErrorKind, 'server-error' | 'rate-limited' | 'unknown'>;
  message: string;
  at: number;
}

interface ConnectionState {
  server: ServerStatus;
  database: DatabaseStatus;
  realtime: RealtimeStatus;
  lastCheckedAt: number | null;
  apiProblem: ApiProblem | null;
  setStatus: (update: Partial<Pick<ConnectionState, 'server' | 'database' | 'realtime' | 'lastCheckedAt'>>) => void;
  setApiProblem: (problem: Omit<ApiProblem, 'at'>) => void;
  clearApiProblem: () => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  server: 'checking',
  database: 'checking',
  realtime: 'connecting',
  lastCheckedAt: null,
  apiProblem: null,
  setStatus: (update) => set(update),
  setApiProblem: (problem) => set({ apiProblem: { ...problem, at: Date.now() } }),
  clearApiProblem: () => set({ apiProblem: null }),
}));
