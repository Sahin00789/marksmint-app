import { create } from 'zustand';

export type NotificationKind = 'success' | 'error' | 'info';

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  description?: string;
  createdAt: number;
  read: boolean;
}

type NewNotification = Pick<AppNotification, 'kind' | 'title' | 'description'>;

interface NotificationState {
  items: AppNotification[];
  add: (input: NewNotification) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clear: () => void;
}

/** Session-only: there is no server notification feed yet, and this avoids
 * leaking one user's activity to the next account on a shared device. */
const MAX_ITEMS = 50;
let sequence = 0;

export const useNotificationStore = create<NotificationState>((set) => ({
  items: [],
  add: (input) =>
    set((state) => ({
      items: [
        {
          ...input,
          id: `notification-${Date.now()}-${sequence++}`,
          createdAt: Date.now(),
          read: false,
        },
        ...state.items,
      ].slice(0, MAX_ITEMS),
    })),
  markRead: (id) =>
    set((state) => ({
      items: state.items.map((item) => (item.id === id ? { ...item, read: true } : item)),
    })),
  markAllRead: () =>
    set((state) => ({ items: state.items.map((item) => ({ ...item, read: true })) })),
  clear: () => set({ items: [] }),
}));
