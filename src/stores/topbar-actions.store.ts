import { create } from 'zustand';

export interface TopbarRefreshAction {
  onClick: () => void | Promise<void>;
  busy?: boolean;
}

interface TopbarActionsState {
  refresh: (TopbarRefreshAction & { id: string }) | null;
  setRefresh: (id: string, action: TopbarRefreshAction) => void;
  clearRefresh: (id: string) => void;
}

/** Page-owned actions rendered in the workspace topbar instead of the page body. */
export const useTopbarActionsStore = create<TopbarActionsState>((set) => ({
  refresh: null,
  setRefresh: (id, action) => set({ refresh: { id, ...action } }),
  clearRefresh: (id) =>
    set((state) => (state.refresh?.id === id ? { refresh: null } : state)),
}));
