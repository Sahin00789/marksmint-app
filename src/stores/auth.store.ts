import { create } from 'zustand';
import type { SchoolSummary, UserSummary } from '../types/auth.js';
import {
  broadcastAuth,
  broadcastLogout,
  broadcastTokens,
  subscribeAuthSync,
} from '../services/auth-sync.js';

interface AuthState {
  accessToken: string | null;
  csrfToken: string | null;
  user: UserSummary | null;
  school: SchoolSummary | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  setAuth: (data: {
    accessToken: string;
    csrfToken: string;
    user: UserSummary;
    school: SchoolSummary;
  }) => void;
  setTokens: (accessToken: string, csrfToken: string) => void;
  setUser: (user: UserSummary) => void;
  setSchool: (school: SchoolSummary) => void;
  clearAuth: () => void;
  setInitialized: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  csrfToken: null,
  user: null,
  school: null,
  isAuthenticated: false,
  isInitialized: false,
  setAuth: ({ accessToken, csrfToken, user, school }) => {
    set({
      accessToken,
      csrfToken,
      user,
      school,
      isAuthenticated: true,
      isInitialized: true,
    });
    broadcastAuth({ accessToken, csrfToken, user, school });
  },
  setTokens: (accessToken, csrfToken) => {
    set({ accessToken, csrfToken });
    broadcastTokens(accessToken, csrfToken);
  },
  setUser: (user) => set({ user }),
  setSchool: (school) => set({ school }),
  clearAuth: () => {
    const wasAuthenticated = get().isAuthenticated;
    set({
      accessToken: null,
      csrfToken: null,
      user: null,
      school: null,
      isAuthenticated: false,
      isInitialized: true,
    });
    if (wasAuthenticated) {
      broadcastLogout();
    }
  },
  setInitialized: () => set({ isInitialized: true }),
}));

subscribeAuthSync({
  onAuth: ({ accessToken, csrfToken, user, school }) => {
    useAuthStore.setState({
      accessToken,
      csrfToken,
      user,
      school,
      isAuthenticated: true,
      isInitialized: true,
    });
  },
  onTokens: ({ accessToken, csrfToken }) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    useAuthStore.setState({ accessToken, csrfToken });
  },
  onLogout: () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    useAuthStore.setState({
      accessToken: null,
      csrfToken: null,
      user: null,
      school: null,
      isAuthenticated: false,
      isInitialized: true,
    });
  },
});
