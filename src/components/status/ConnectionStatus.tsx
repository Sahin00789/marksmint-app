import React from 'react';
import {
  CheckCircle2,
  Clock3,
  Database,
  Radio,
  Server,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { useConnectionStore } from '../../stores/connection.store.js';

type Tone = 'healthy' | 'pending' | 'down';

const TONE_PILL: Record<Tone, string> = {
  healthy: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  down: 'border-rose-200 bg-rose-50 text-rose-700',
};

const TONE_DOT: Record<Tone, string> = {
  healthy: 'bg-emerald-400',
  pending: 'bg-amber-400',
  down: 'bg-rose-400',
};

const TONE_ICON: Record<Tone, LucideIcon> = {
  healthy: CheckCircle2,
  pending: Clock3,
  down: XCircle,
};

const SERVER_LABEL = {
  checking: 'Checking',
  online: 'Online',
  offline: 'Offline',
} as const;

const DATABASE_LABEL = {
  checking: 'Checking',
  connected: 'Connected',
  unavailable: 'Unavailable',
  unknown: 'Unknown',
} as const;

const REALTIME_LABEL = {
  connecting: 'Connecting',
  connected: 'Connected',
  disconnected: 'Disconnected',
} as const;

function useStatusSummary() {
  const { server, database, realtime, lastCheckedAt } = useConnectionStore();

  const tones: Tone[] = [
    server === 'online' ? 'healthy' : server === 'offline' ? 'down' : 'pending',
    database === 'connected' ? 'healthy' : database === 'unavailable' ? 'down' : 'pending',
    realtime === 'connected' ? 'healthy' : realtime === 'disconnected' ? 'down' : 'pending',
  ];

  const overallTone: Tone = tones.includes('down')
    ? 'down'
    : tones.includes('pending')
      ? 'pending'
      : 'healthy';
  const overallLabel =
    overallTone === 'healthy'
      ? 'All systems live'
      : overallTone === 'pending'
        ? 'Connecting…'
        : 'Service disruption';
  const details = `Server: ${SERVER_LABEL[server]} · Database: ${DATABASE_LABEL[database]} · Realtime: ${REALTIME_LABEL[realtime]}`;

  return {
    server,
    database,
    realtime,
    lastCheckedAt,
    overallTone,
    overallLabel,
    details,
  };
}

const StatusPill: React.FC<{
  icon: LucideIcon;
  label: string;
  title: string;
  tone: Tone;
}> = ({ icon: Icon, label, title, tone }) => (
  <span
    title={title}
    aria-label={title}
    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border px-2 py-1 ${TONE_PILL[tone]}`}
  >
    <Icon className="h-3.5 w-3.5 shrink-0" />
    <span className="truncate text-[10px] font-semibold">{label}</span>
  </span>
);

export const ConnectionStatusPanel: React.FC = () => {
  const { server, database, realtime, lastCheckedAt, overallLabel, details } = useStatusSummary();
  const checkedText =
    lastCheckedAt !== null
      ? `Last checked ${new Date(lastCheckedAt).toLocaleTimeString()}`
      : 'Checking…';

  return (
    <section
      aria-label={`System status: ${overallLabel}`}
      title={`${details} · ${checkedText}`}
      className="flex w-full items-center gap-2 rounded-full border border-[#E2E8F0] bg-white/85 px-2 py-1.5 shadow-[0_12px_30px_-24px_rgba(15,23,42,0.4)] backdrop-blur"
    >
      <StatusPill
        icon={Server}
        label="Server"
        title={`Server: ${SERVER_LABEL[server]}`}
        tone={server === 'online' ? 'healthy' : server === 'offline' ? 'down' : 'pending'}
      />
      <StatusPill
        icon={Database}
        label="Postgres"
        title={`Postgres: ${DATABASE_LABEL[database]}`}
        tone={database === 'connected' ? 'healthy' : database === 'unavailable' ? 'down' : 'pending'}
      />
      <StatusPill
        icon={Radio}
        label="Realtime"
        title={`Realtime: ${REALTIME_LABEL[realtime]}`}
        tone={realtime === 'connected' ? 'healthy' : realtime === 'disconnected' ? 'down' : 'pending'}
      />
    </section>
  );
};

export const ConnectionStatusStrip: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { server, database, realtime, lastCheckedAt, overallLabel, details } = useStatusSummary();
  const checkedText =
    lastCheckedAt !== null
      ? `Last checked ${new Date(lastCheckedAt).toLocaleTimeString()}`
      : 'Checking…';

  const items: Array<{ label: string; title: string; tone: Tone }> = [
    {
      label: 'Server',
      title: `Server: ${SERVER_LABEL[server]}`,
      tone: server === 'online' ? 'healthy' : server === 'offline' ? 'down' : 'pending',
    },
    {
      label: 'DB',
      title: `Database: ${DATABASE_LABEL[database]}`,
      tone: database === 'connected' ? 'healthy' : database === 'unavailable' ? 'down' : 'pending',
    },
    {
      label: 'WS',
      title: `Realtime: ${REALTIME_LABEL[realtime]}`,
      tone: realtime === 'connected' ? 'healthy' : realtime === 'disconnected' ? 'down' : 'pending',
    },
  ];

  return (
    <section
      aria-label={`System status: ${overallLabel}`}
      title={`${details} · ${checkedText}`}
      className={`flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-[#8ba0c2] ${className}`}
    >
      {items.map((item) => (
        <span
          key={item.label}
          title={item.title}
          aria-label={item.title}
          className="inline-flex min-w-0 items-center gap-1.5"
        >
          <span aria-hidden className={`h-1.5 w-1.5 flex-none rounded-full ${TONE_DOT[item.tone]}`} />
          <span className="truncate">{item.label}</span>
        </span>
      ))}
    </section>
  );
};

export const ConnectionStatusBadge: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { overallTone, overallLabel, details, lastCheckedAt } = useStatusSummary();
  const OverallIcon = TONE_ICON[overallTone];
  const checkedText =
    lastCheckedAt !== null
      ? `Last checked ${new Date(lastCheckedAt).toLocaleTimeString()}`
      : 'Checking…';

  return (
    <span
      title={`${details} · ${checkedText}`}
      aria-label={`System status: ${overallLabel}`}
      className={`inline-flex flex-none items-center justify-center rounded-full border ${compact ? 'h-9 w-9' : 'h-8 w-8'} ${TONE_PILL[overallTone]}`}
    >
      <OverallIcon className={compact ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
    </span>
  );
};
