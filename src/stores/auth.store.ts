import { create } from 'zustand';
import type { SchoolSummary, UserSummary } from '../types/auth.js';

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

export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  csrfToken: null,
  user: null,
  school: null,
  isAuthenticated: false,
  isInitialized: false,
  setAuth: ({ accessToken, csrfToken, user, school }) =>
    set({
      accessToken,
      csrfToken,
      user,
      school,
      isAuthenticated: true,
      isInitialized: true,
    }),
  setTokens: (accessToken, csrfToken) => set({ accessToken, csrfToken }),
  setUser: (user) => set({ user }),
  setSchool: (school) => set({ school }),
  clearAuth: () =>
    set({
      accessToken: null,
      csrfToken: null,
      user: null,
      school: null,
      isAuthenticated: false,
      isInitialized: true,
    }),
  setInitialized: () => set({ isInitialized: true }),
}));
