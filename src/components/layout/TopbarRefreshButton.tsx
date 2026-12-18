import { RefreshCw } from 'lucide-react';
import { useTopbarActionsStore } from '../../stores/topbar-actions.store.js';

/** Icon-only refresh control for workspace topbars. No label is rendered. */
export function TopbarRefreshButton() {
  const action = useTopbarActionsStore((state) => state.refresh);
  if (!action) return null;

  const busy = Boolean(action.busy);
  return (
    <button
      type="button"
      onClick={() => void action.onClick()}
      disabled={busy}
      aria-label={busy ? 'Refreshing data' : 'Refresh data'}
      aria-busy={busy}
      title={busy ? 'Refreshing data' : 'Refresh data'}
      className="inline-flex h-8 w-8 flex-none items-center justify-center rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-[#536177] transition-colors hover:border-[#0F766E]/40 hover:bg-teal-50 hover:text-[#0F766E] disabled:cursor-wait disabled:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
    >
      <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
    </button>
  );
}
