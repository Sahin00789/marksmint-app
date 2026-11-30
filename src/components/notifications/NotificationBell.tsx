import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Bell, CheckCheck, CheckCircle2, Info, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE_OUT } from '../motion/animations.js';
import { useNotificationStore, type AppNotification } from '../../stores/notification.store.js';

function KindIcon({ kind }: { kind: AppNotification['kind'] }) {
  if (kind === 'error') return <AlertCircle className="h-4 w-4" aria-hidden="true" />;
  if (kind === 'success') return <CheckCircle2 className="h-4 w-4" aria-hidden="true" />;
  return <Info className="h-4 w-4" aria-hidden="true" />;
}

const KIND_TONE: Record<AppNotification['kind'], string> = {
  error: 'bg-rose-50 text-rose-600 ring-1 ring-rose-100',
  success: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100',
  info: 'bg-slate-100 text-[#475569] ring-1 ring-slate-200/70',
};

function formatNotificationTime(createdAt: number): string {
  const date = new Date(createdAt);
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  if (sameDay) {
    return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }

  return date.toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const NotificationBell: React.FC = () => {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);
  const dialogId = useId();
  const headingId = useId();

  const items = useNotificationStore((state) => state.items);
  const markRead = useNotificationStore((state) => state.markRead);
  const markAllRead = useNotificationStore((state) => state.markAllRead);
  const clear = useNotificationStore((state) => state.clear);
  const unread = items.filter((item) => !item.read).length;

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      closeRef.current?.focus();
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpen(false);
      };
      window.addEventListener('keydown', onKeyDown);

      return () => {
        document.body.style.overflow = previousOverflow;
        window.removeEventListener('keydown', onKeyDown);
      };
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      triggerRef.current?.focus();
    }
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Notifications${unread > 0 ? `, ${unread} unread` : ''}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? dialogId : undefined}
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[#CBD5E1] bg-white text-[#536177] transition-colors hover:border-[#0F766E]/40 hover:bg-teal-50 hover:text-[#0F766E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]/50"
      >
        <Bell size={16} aria-hidden="true" />
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#0F766E] px-1 text-[9px] font-bold text-white ring-2 ring-white"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {createPortal(
        <AnimatePresence>
          {open && (
            <div className="fixed inset-0 z-[80]">
              <motion.div
                className="absolute inset-0 bg-[#0F172A]/45 backdrop-blur-[2px]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setOpen(false)}
                aria-hidden="true"
              />

              <motion.aside
                id={dialogId}
                role="dialog"
                aria-modal="true"
                aria-labelledby={headingId}
                className="absolute inset-y-0 right-0 flex w-full max-w-[min(400px,100vw)] flex-col border-l border-[#E2E8F0] bg-white shadow-[-20px_0_60px_-24px_rgba(15,23,42,0.35)]"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.24, ease: EASE_OUT }}
              >
                <div className="flex flex-none items-start justify-between gap-3 border-b border-[#E2E8F0] bg-gradient-to-b from-white to-[#F8FAFC] px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 id={headingId} className="text-[15px] font-bold tracking-tight text-[#0F172A]">
                        Notifications
                      </h2>
                      {unread > 0 && (
                        <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-teal-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0F766E] ring-1 ring-teal-200/70">
                          {unread} new
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#64748B]">
                      {unread > 0 ? 'Review recent updates from this session.' : 'You are all caught up.'}
                    </p>
                  </div>

                  <div className="flex flex-none items-center gap-1">
                    <button
                      type="button"
                      onClick={markAllRead}
                      disabled={unread === 0}
                      title="Mark all as read"
                      aria-label="Mark all as read"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]/50 disabled:pointer-events-none disabled:opacity-40"
                    >
                      <CheckCheck className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={clear}
                      disabled={items.length === 0}
                      title="Clear notifications"
                      aria-label="Clear notifications"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]/50 disabled:pointer-events-none disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      ref={closeRef}
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close notifications"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]/50"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-4">
                  {items.length === 0 ? (
                    <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 px-6 text-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F5F9] text-[#94A3B8] ring-1 ring-[#E2E8F0]">
                        <Bell className="h-7 w-7" aria-hidden="true" />
                      </span>
                      <div className="space-y-1">
                        <p className="text-[14px] font-semibold text-[#334155]">No notifications yet</p>
                        <p className="max-w-[24rem] text-[12px] leading-relaxed text-[#64748B]">
                          Important updates from this session will appear here.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <ul className="space-y-2" aria-label="Notification list">
                      {items.map((item) => (
                        <li key={item.id}>
                          <button
                            type="button"
                            onClick={() => markRead(item.id)}
                            className={`group flex w-full gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]/50 ${
                              item.read
                                ? 'border-[#E2E8F0] bg-white hover:border-[#CBD5E1] hover:bg-[#F8FAFC]'
                                : 'border-teal-200/80 bg-teal-50/35 hover:bg-teal-50/60'
                            }`}
                          >
                            <span
                              className={`mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-lg ${KIND_TONE[item.kind]}`}
                            >
                              <KindIcon kind={item.kind} />
                            </span>

                            <span className="min-w-0 flex-1">
                              <span className="flex items-start justify-between gap-3">
                                <span
                                  className={`block min-w-0 text-[13px] leading-snug ${
                                    item.read ? 'font-medium text-[#334155]' : 'font-semibold text-[#0F172A]'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                {!item.read && (
                                  <span
                                    className="mt-1.5 h-2 w-2 flex-none rounded-full bg-[#0F766E]"
                                    aria-label="Unread"
                                  />
                                )}
                              </span>

                              {item.description && (
                                <span className="mt-1 block text-[12px] leading-relaxed text-[#64748B]">
                                  {item.description}
                                </span>
                              )}

                              <span className="mt-2 block text-[11px] font-medium text-[#94A3B8]">
                                {formatNotificationTime(item.createdAt)}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
};
