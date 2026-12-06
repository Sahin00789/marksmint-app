import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Globe2,
  HelpCircle,
  Info,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '../ui/Button.js';
import { Modal } from '../ui/Modal.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../constants/nav.js';
import { authApi } from '../../services/endpoints/auth.api.js';
import { useAuthStore } from '../../stores/auth.store.js';
import type { UserSession } from '../../types/auth.js';
import { describeDevice, type DeviceKind, type DeviceSummary } from '../../utils/device.js';
import { formatDateTime } from '../../utils/format.js';

type ConfirmState =
  | { type: 'session'; session: UserSession }
  | { type: 'scope'; scope: 'OTHERS' | 'ALL' }
  | null;

const DEVICE_ICONS: Record<DeviceKind, LucideIcon> = {
  desktop: Monitor,
  mobile: Smartphone,
  tablet: Tablet,
  unknown: HelpCircle,
};

function sessionDeviceKey(userAgent: string | null): string {
  const device = describeDevice(userAgent);
  return `${device.name}|${device.kind}`;
}

interface SessionGroup {
  key: string;
  device: DeviceSummary;
  sessions: UserSession[];
}

export interface LoggedDevicesModalProps {
  open: boolean;
  onClose: () => void;
}

export function LoggedDevicesModal({ open, onClose }: LoggedDevicesModalProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.listSessions,
    enabled: open,
  });

  useEffect(() => {
    if (open) return;
    setConfirm(null);
    setNotice(null);
  }, [open]);

  const sessions = useMemo(
    () =>
      [...(sessionsQuery.data ?? [])].sort(
        (a, b) =>
          Number(b.current) - Number(a.current) ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [sessionsQuery.data],
  );

  // The backend keeps one row per (user, device id), but one physical device can
  // produce several ids (different browsers/profiles, cleared site data, etc.).
  // Combine rows that resolve to the same visible device label so the modal shows
  // one card per device while still listing every individual sign-in.
  const deviceGroups = useMemo(() => {
    const byKey = new Map<string, SessionGroup>();
    for (const session of sessions) {
      const device = describeDevice(session.userAgent);
      const key = sessionDeviceKey(session.userAgent);
      const existing = byKey.get(key);
      if (existing) {
        existing.sessions.push(session);
      } else {
        byKey.set(key, { key, device, sessions: [session] });
      }
    }

    const latestActivity = (group: SessionGroup) =>
      Math.max(
        ...group.sessions.map((session) =>
          new Date(session.lastUsedAt ?? session.createdAt).getTime(),
        ),
      );

    return [...byKey.values()].sort((a, b) => {
      const currentDiff =
        Number(b.sessions.some((session) => session.current)) -
        Number(a.sessions.some((session) => session.current));
      return currentDiff || latestActivity(b) - latestActivity(a);
    });
  }, [sessions]);

  const otherSessionsCount = sessions.filter((session) => !session.current).length;
  const isBusy = sessionsQuery.isFetching;

  const finishSignOut = () => {
    clearAuth();
    void queryClient.removeQueries({ queryKey: ['auth', 'sessions'] });
    navigate('/auth/login', { replace: true });
  };

  const revokeSessionMutation = useMutation({
    mutationFn: (id: string) => authApi.revokeSession(id),
    meta: { toast: { success: 'Device signed out.', error: 'Could not sign out device.' } },
    onSuccess: (_data, id) => {
      setConfirm(null);
      if (sessionsQuery.data?.find((session) => session.id === id)?.current) {
        finishSignOut();
        return;
      }
      setNotice('That device has been signed out.');
      void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
  });

  const revokeScopeMutation = useMutation({
    mutationFn: (scope: 'OTHERS' | 'ALL') => authApi.revokeSessions(scope),
    meta: { toast: { success: 'Sessions signed out.', error: 'Could not sign out sessions.' } },
    onSuccess: (_data, scope) => {
      setConfirm(null);
      if (scope === 'ALL') {
        finishSignOut();
        return;
      }
      setNotice('All other devices have been signed out.');
      void queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    },
  });

  const openConfirm = (next: Exclude<ConfirmState, null>) => {
    setNotice(null);
    revokeSessionMutation.reset();
    revokeScopeMutation.reset();
    setConfirm(next);
  };

  const mutationError = revokeSessionMutation.error ?? revokeScopeMutation.error;
  const isRevoking = revokeSessionMutation.isPending || revokeScopeMutation.isPending;

  const handleConfirm = () => {
    if (!confirm) return;
    if (confirm.type === 'session') {
      revokeSessionMutation.mutate(confirm.session.id);
    } else {
      revokeScopeMutation.mutate(confirm.scope);
    }
  };

  const confirmCopy = (() => {
    if (!confirm) return { title: '', description: '' };
    if (confirm.type === 'session') {
      return {
        title: confirm.session.current ? 'Sign out this sign-in?' : 'Sign out the selected sign-in?',
        description: confirm.session.current
          ? 'You will be signed out of MarksMint on this device immediately. You can sign in again with Google or an email verification code.'
          : `This sign-in on ${describeDevice(confirm.session.userAgent).name} (signed in ${formatDateTime(confirm.session.createdAt)}) will end the next time it contacts MarksMint.`,
      };
    }
    return confirm.scope === 'OTHERS'
      ? {
          title: 'Sign out all other devices?',
          description: 'Every other active sign-in will be revoked. This device stays signed in.',
        }
      : {
          title: 'Sign out everywhere?',
          description: 'You will be signed out here and on every other device immediately.',
        };
  })();

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title="Logged-in devices"
        icon={<ShieldCheck className="h-5 w-5" />}
        size="lg"
        compact
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              disabled={otherSessionsCount === 0 || isBusy || isRevoking}
              onClick={() => openConfirm({ type: 'scope', scope: 'OTHERS' })}
            >
              <LogOut className="h-3.5 w-3.5" /> Sign out other devices
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={isBusy || isRevoking}
              onClick={() => openConfirm({ type: 'scope', scope: 'ALL' })}
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Sign out everywhere
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 sm:space-y-3">
          {notice && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-800 sm:text-xs">
              <CheckCircle2 className="h-4 w-4 shrink-0" /> {notice}
            </div>
          )}

          <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-2 text-[10.5px] leading-relaxed text-sky-900 sm:px-3 sm:text-[11px]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600" />
            <p>
              Only active sign-ins are listed. Network labels are hashed fingerprints, never raw IP
              addresses.
            </p>
          </div>

          {sessionsQuery.isLoading ? (
            <LoadingState label="Loading signed-in devices…" />
          ) : sessionsQuery.error ? (
            <ErrorBanner
              error={sessionsQuery.error}
              title="Could not load signed-in devices"
              onRetry={() => void sessionsQuery.refetch()}
            />
          ) : deviceGroups.length === 0 ? (
            <EmptyState
              title="No active sessions"
              description="Sign in again to see this device listed here."
              icon={ShieldCheck}
            />
          ) : (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[#475569] sm:text-xs">
                  {deviceGroups.length} device{deviceGroups.length === 1 ? '' : 's'} ·{' '}
                  {sessions.length} active sign-in{sessions.length === 1 ? '' : 's'}
                </p>
                <Button
                  variant="ghost"
                  size="xs"
                  loading={sessionsQuery.isFetching}
                  disabled={isRevoking}
                  onClick={() => void sessionsQuery.refetch()}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Refresh
                </Button>
              </div>

              <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
                {deviceGroups.map((group) => {
                  const DeviceIcon = DEVICE_ICONS[group.device.kind];
                  const isCurrentDevice = group.sessions.some((session) => session.current);
                  return (
                    <div
                      key={group.key}
                      className={`min-w-0 overflow-hidden rounded-xl border bg-white shadow-xs sm:rounded-2xl ${
                        isCurrentDevice
                          ? 'border-teal-200 ring-1 ring-teal-100'
                          : 'border-[#E2E8F0]'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-2.5 p-3 sm:gap-3 sm:p-4">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 sm:rounded-xl"
                          style={{
                            backgroundColor: SCREEN_ACCENTS.security!.soft,
                            color: SCREEN_ACCENTS.security!.solid,
                          }}
                        >
                          <DeviceIcon className="h-4 w-4 sm:h-5 sm:w-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-[13px] font-bold text-[#0F172A] sm:text-sm">
                            {group.device.name}
                          </h2>
                          <p className="mt-0.5 text-[10.5px] text-[#64748B] sm:text-[11px]">
                            {group.device.detail}
                          </p>
                          {(isCurrentDevice || group.sessions.length > 1) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {isCurrentDevice && (
                                <Pill tone="success">
                                  <CheckCircle2 className="h-3 w-3" /> This device
                                </Pill>
                              )}
                              {group.sessions.length > 1 && (
                                <Pill tone="neutral">{group.sessions.length} sign-ins</Pill>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t border-[#F1F5F9] bg-slate-50/60 p-2 sm:space-y-2 sm:p-3">
                        {group.sessions.map((session) => (
                          <div
                            key={session.id}
                            className="rounded-lg border border-slate-100 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:rounded-xl"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[9px] font-bold uppercase tracking-[0.08em] text-[#94A3B8]">
                                  Signed in
                                </p>
                                <p className="truncate text-[11.5px] font-semibold text-[#334155] sm:text-xs">
                                  {formatDateTime(session.createdAt)}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={isRevoking}
                                onClick={() => openConfirm({ type: 'session', session })}
                                className="-mr-1 inline-flex h-7 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-rose-600 transition-colors hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 disabled:cursor-not-allowed disabled:opacity-55"
                              >
                                <Trash2 className="h-3.5 w-3.5" />{' '}
                                {session.current ? 'Sign out' : 'Revoke'}
                              </button>
                            </div>

                            <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-2 gap-y-1 border-t border-slate-100 pt-2 text-[10px] text-[#64748B] sm:text-[10.5px]">
                              <dt className="inline-flex items-center gap-1">
                                <RefreshCw className="h-3 w-3" /> Last active
                              </dt>
                              <dd className="truncate text-right font-semibold text-[#334155]">
                                {formatDateTime(session.lastUsedAt)}
                              </dd>
                              <dt className="inline-flex items-center gap-1">
                                <Globe2 className="h-3 w-3" /> Network
                              </dt>
                              <dd className="truncate text-right font-mono font-semibold text-[#334155]">
                                {session.ipHashPrefix
                                  ? `${session.ipHashPrefix.slice(0, 8)}…`
                                  : 'Not recorded'}
                              </dd>
                            </dl>

                            {session.current && (
                              <p className="mt-1.5 inline-flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wide text-emerald-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Active now
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Modal>

      <Modal
        open={confirm !== null}
        title={confirmCopy.title}
        description={confirmCopy.description}
        icon={<ShieldCheck className="h-5 w-5" />}
        size="sm"
        onClose={() => setConfirm(null)}
        footer={
          <>
            <Button variant="secondary" disabled={isRevoking} onClick={() => setConfirm(null)}>
              Cancel
            </Button>
            <Button variant="danger" loading={isRevoking} onClick={handleConfirm}>
              Sign out
            </Button>
          </>
        }
      >
        {mutationError && (
          <div className="mb-3">
            <ErrorBanner error={mutationError} title="Could not revoke the session" />
          </div>
        )}
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
          This cannot be undone. The affected sign-in will need to sign in again with their school
          account.
        </div>
      </Modal>
    </>
  );
}
