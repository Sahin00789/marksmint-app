import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock3,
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
import { PageHeader } from '../../../components/ui/PageHeader.js';
import { Button } from '../../../components/ui/Button.js';
import { Modal } from '../../../components/ui/Modal.js';
import { EmptyState, ErrorBanner, LoadingState, Pill } from '../../../components/ui/Feedback.js';
import { SCREEN_ACCENTS } from '../../../constants/nav.js';
import { authApi } from '../../../services/endpoints/auth.api.js';
import { useAuthStore } from '../../../stores/auth.store.js';
import type { UserSession } from '../../../types/auth.js';
import { describeDevice, type DeviceKind, type DeviceSummary } from '../../../utils/device.js';
import { formatDateTime } from '../../../utils/format.js';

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

export function SessionsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clearAuth = useAuthStore((state) => state.clearAuth);
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sessionsQuery = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.listSessions,
  });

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
  // Combine rows that resolve to the same visible device label so the page shows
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
          ? 'You will be signed out of MarksMint on this device immediately. You can sign in again with your email and verification code.'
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
    <div>
      <PageHeader
        title="Logged-in devices"
        description="Review where your account is signed in and revoke devices you do not recognise."
        breadcrumbs={[{ label: 'Workspace' }, { label: 'Logged-in devices' }]}
        icon={ShieldCheck}
        iconAccent={SCREEN_ACCENTS.security}
        actions={
          <div className="flex flex-wrap items-center gap-2">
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
          </div>
        }
      />

      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4" /> {notice}
        </div>
      )}

      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-relaxed text-sky-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
        <p>
          Only active sign-ins are listed here. Sign-ins with the same device label are combined,
          and each one is still listed separately so you can revoke it. Network labels are hashed
          fingerprints, never raw IP addresses.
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
          <div className="mb-3 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-[#475569]">
              {deviceGroups.length} device{deviceGroups.length === 1 ? '' : 's'} · {sessions.length}{' '}
              active sign-in{sessions.length === 1 ? '' : 's'}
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

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {deviceGroups.map((group) => {
              const DeviceIcon = DEVICE_ICONS[group.device.kind];
              const isCurrentDevice = group.sessions.some((session) => session.current);
              return (
                <div
                  key={group.key}
                  className={`rounded-2xl border bg-white p-4 shadow-xs ${
                    isCurrentDevice ? 'border-teal-200 ring-1 ring-teal-100' : 'border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: SCREEN_ACCENTS.security!.soft,
                          color: SCREEN_ACCENTS.security!.solid,
                        }}
                      >
                        <DeviceIcon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="truncate text-sm font-bold text-[#0F172A]">
                            {group.device.name}
                          </h2>
                          {isCurrentDevice && (
                            <Pill tone="success">
                              <CheckCircle2 className="h-3 w-3" /> This device
                            </Pill>
                          )}
                          {group.sessions.length > 1 && (
                            <Pill tone="neutral">{group.sessions.length} sign-ins</Pill>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#64748B]">{group.device.detail}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-[#F1F5F9] pt-3">
                    {group.sessions.map((session) => (
                      <div key={session.id} className="rounded-xl bg-slate-50/70 p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1 text-[11px] text-[#64748B]">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              <span className="inline-flex items-center gap-1.5">
                                <Clock3 className="h-3.5 w-3.5" /> Signed in
                              </span>
                              <span className="font-semibold text-[#334155]">
                                {formatDateTime(session.createdAt)}
                              </span>
                              {session.current && (
                                <span className="font-semibold text-emerald-700">Current</span>
                              )}
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex items-center gap-1.5">
                                <RefreshCw className="h-3.5 w-3.5" /> Last active
                              </span>
                              <span className="font-semibold text-[#334155]">
                                {formatDateTime(session.lastUsedAt)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-3">
                              <span className="inline-flex items-center gap-1.5">
                                <Globe2 className="h-3.5 w-3.5" /> Network fingerprint
                              </span>
                              <span className="font-mono font-semibold text-[#334155]">
                                {session.ipHashPrefix
                                  ? `${session.ipHashPrefix.slice(0, 8)}…`
                                  : 'Not recorded'}
                              </span>
                            </div>
                          </div>
                          <Button
                            variant="ghost"
                            size="xs"
                            disabled={isRevoking}
                            onClick={() => openConfirm({ type: 'session', session })}
                          >
                            <Trash2 className="h-3.5 w-3.5" />{' '}
                            {session.current ? 'Sign out' : 'Revoke'}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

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
          This cannot be undone. The affected sign-in will need to sign in again with your school
          email.
        </div>
      </Modal>

    </div>
  );
}
