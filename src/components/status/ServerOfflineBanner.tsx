import React, { useEffect } from 'react';
import { RotateCw, WifiOff } from 'lucide-react';
import { useConnectionStore } from '../../stores/connection.store.js';

const FALLBACK_MESSAGE =
  'The server cannot be reached. Check your connection or start the backend server, then retry.';

/**
 * Health polling catches a down API, while this banner also reacts to failed
 * real requests (CORS, DNS, timeout, 5xx) so users never just see a silent hang.
 */
export const ServerOfflineBanner: React.FC = () => {
  const server = useConnectionStore((state) => state.server);
  const database = useConnectionStore((state) => state.database);
  const apiProblem = useConnectionStore((state) => state.apiProblem);
  const clearApiProblem = useConnectionStore((state) => state.clearApiProblem);

  useEffect(() => {
    // A successful health poll proves the API is back; do not keep an old
    // reachability warning on screen. A config/HTML-response problem stays
    // visible until the deployment is fixed.
    if (server === 'online' && (apiProblem?.kind === 'unreachable' || apiProblem?.kind === 'offline')) {
      clearApiProblem();
    }
  }, [server, apiProblem?.kind, clearApiProblem]);

  const visible = server === 'offline' || apiProblem !== null;
  if (!visible) return null;

  const message = apiProblem?.message ??
    (database === 'unavailable'
      ? 'The server is up, but its database is unavailable. Please try again shortly.'
      : FALLBACK_MESSAGE);

  return (
    <div
      role="alert"
      className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-center text-[12px] font-medium text-rose-800 shadow-sm"
    >
      <WifiOff aria-hidden className="h-4 w-4 shrink-0" />
      <span>{message}</span>
      <button
        type="button"
        onClick={() => {
          clearApiProblem();
          window.location.reload();
        }}
        className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
      >
        <RotateCw aria-hidden className="h-3 w-3" />
        Retry
      </button>
    </div>
  );
};
