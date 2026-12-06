import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Save } from 'lucide-react';

export interface KeyboardActionBarProps {
  visible: boolean;
  canEdit?: boolean;
  busy?: boolean;
  canPrevious?: boolean;
  hint?: string;
  /** Keep the bar visible on large screens too (used by the rapid entry screen). */
  showOnDesktop?: boolean;
  /** Optional on-screen numeric keypad rendered beside the action buttons. */
  keypad?: ReactNode;
  /** Active student card, docked directly against the keyboard. */
  activeCard?: ReactNode;
  onPrevious: () => void;
  onNext: () => void;
  onSaveAndNext: () => void;
}

/**
 * Bottom console for marks entry. Actions sit beside the number keys on larger
 * screens and in a full-width row under the keypad on phones. The active student
 * card stays attached to the console. `visualViewport` keeps the console above
 * the soft keyboard on Android.
 */
export function KeyboardActionBar({
  visible,
  canEdit = true,
  busy = false,
  canPrevious = true,
  hint,
  showOnDesktop = false,
  keypad,
  activeCard,
  onPrevious,
  onNext,
  onSaveAndNext,
}: KeyboardActionBarProps) {
  const [keyboardOffset, setKeyboardOffset] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!visible || typeof window === 'undefined' || !window.visualViewport) {
      setKeyboardOffset(0);
      return;
    }
    const viewport = window.visualViewport;
    let frame = 0;
    const update = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        setKeyboardOffset(Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop));
      });
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [visible]);

  useEffect(() => {
    const node = barRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const update = () =>
      document.documentElement.style.setProperty('--marks-dock-height', `${node.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, activeCard, keypad]);

  if (!visible) return null;

  const rowClass =
    'flex h-10 items-center justify-center gap-1 rounded-lg border px-1 text-[11px] font-extrabold transition-colors active:scale-[0.97] disabled:opacity-40 touch-manipulation select-none';
  const sideClass =
    'flex min-h-12 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-center text-[11px] font-extrabold leading-none transition-colors active:scale-[0.97] disabled:opacity-40 touch-manipulation select-none';

  const actions = (side: boolean) => {
    const base = side ? sideClass : rowClass;
    return (
      <>
        <button
          type="button"
          onClick={onPrevious}
          disabled={!canPrevious || busy}
          aria-label="Previous student"
          className={`${base} border-[#CBD5E1] bg-white text-[#334155] hover:bg-slate-50`}
        >
          <ChevronLeft className={side ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0'} />
          {side ? 'Prev' : 'Previous'}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={busy}
          title="Move to the next student without saving"
          className={`${base} border-[#CBD5E1] bg-white text-[#334155] hover:bg-slate-50`}
        >
          {side && <ChevronRight className="h-4 w-4 shrink-0" />}
          Next
          {!side && <ChevronRight className="h-5 w-5 shrink-0" />}
        </button>
        <button
          type="button"
          onClick={onSaveAndNext}
          disabled={!canEdit || busy}
          aria-label="Save changes and move to the next student"
          title="Save changes, then move to the next student"
          className={`${base} border-[#4F46E5] bg-[#4F46E5] text-white hover:bg-[#4338CA]`}
        >
          <Save className={side ? 'h-4 w-4 shrink-0' : 'h-5 w-5 shrink-0'} />
          {side ? (
            <>
              Save &amp; Next
              <ChevronRight className="h-3 w-3 shrink-0 sm:hidden" />
            </>
          ) : (
            'Save & Next'
          )}
        </button>
      </>
    );
  };

  return (
    <div
      ref={barRef}
      className={`fixed inset-x-0 z-[60] border-t border-[#E2E8F0] bg-white/95 px-3 py-1.5 shadow-[0_-8px_24px_-12px_rgba(15,23,42,0.35)] backdrop-blur ${
        showOnDesktop ? '' : 'md:hidden'
      }`}
      style={{
        bottom: `calc(${keyboardOffset}px + env(safe-area-inset-bottom, 0px))`,
        maxHeight: `calc(100dvh - var(--rapid-top-height, 140px) - ${keyboardOffset}px)`,
      }}
      role="toolbar"
      aria-label="Marks entry keyboard actions"
    >
      <div
        className={`flex min-h-0 w-full flex-col gap-2 ${
          activeCard ? 'sm:flex-row sm:items-stretch sm:gap-4' : 'sm:flex-row sm:items-center sm:gap-3'
        }`}
      >
        {activeCard && <div className="min-w-0 shrink-0 sm:flex-1">{activeCard}</div>}
        <div
          className={`flex min-h-0 flex-col gap-1.5 overflow-y-auto ${
            activeCard ? 'w-full sm:w-auto sm:shrink-0' : 'w-full'
          }`}
        >
          {hint && (
            <p className="hidden truncate text-center text-[10px] font-medium text-[#64748B] sm:block">
              {hint}
            </p>
          )}
          {keypad ? (
            <div className="flex w-full flex-col gap-1.5 sm:flex-row sm:items-stretch">
              <div className="min-w-0 w-full sm:flex-none">{keypad}</div>
              <div className="grid w-full grid-cols-[1fr_1fr_1.7fr] gap-1.5 border-t border-[#F1F5F9] pt-1.5 sm:flex sm:w-[104px] sm:shrink-0 sm:flex-col sm:border-0 sm:pt-0">
                {actions(true)}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5 sm:flex sm:gap-2">{actions(false)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
