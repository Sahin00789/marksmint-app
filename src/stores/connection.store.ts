import { create } from 'zustand';

export type ServerStatus = 'checking' | 'online' | 'offline';
export type DatabaseStatus = 'checking' | 'connected' | 'unavailable' | 'unknown';
export type RealtimeStatus = 'connecting' | 'connected' | 'disconnected';

interface ConnectionState {
  server: ServerStatus;
  database: DatabaseStatus;
  realtime: RealtimeStatus;
  lastCheckedAt: number | null;
  setStatus: (update: Partial<Pick<ConnectionState, 'server' | 'database' | 'realtime' | 'lastCheckedAt'>>) => void;
}

export const useConnectionStore = create<ConnectionState>((set) => ({
  server: 'checking',
  database: 'checking',
  realtime: 'connecting',
  lastCheckedAt: null,
  setStatus: (update) => set(update),
}));
