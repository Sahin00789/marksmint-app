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
  /** Optional on-screen numeric keypad rendered above the action row. */
  keypad?: ReactNode;
  /** Active student card, docked directly against the keyboard. */
  activeCard?: ReactNode;
  onPrevious: () => void;
  onNext: () => void;
  onSaveAndNext: () => void;
}

/**
 * Bottom console for marks entry. Prev and Next sit in a navigation column beside
 * the keypad, while Save & Next spans the full width below. The active student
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

  const actionClass =
    'flex min-h-12 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 text-center text-[11px] font-extrabold leading-none transition-colors active:scale-[0.97] disabled:opacity-40 touch-manipulation select-none';

  const navActions = (
    <>
      <button
        type="button"
        onClick={onPrevious}
        disabled={!canPrevious || busy}
        aria-label="Previous student"
        title="Move to the previous student and discard unsaved edits"
        className={`${actionClass} flex-1 border-[#CBD5E1] bg-white text-[#334155] hover:bg-slate-50`}
      >
        <ChevronLeft className="h-4 w-4 shrink-0" />
        Prev
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={busy}
        aria-label="Next student"
        title="Move to the next student and discard unsaved edits"
        className={`${actionClass} flex-1 border-[#CBD5E1] bg-white text-[#334155] hover:bg-slate-50`}
      >
        Next
        <ChevronRight className="h-4 w-4 shrink-0" />
      </button>
    </>
  );

  const saveAction = (
    <button
      type="button"
      onClick={onSaveAndNext}
      disabled={!canEdit || busy}
      aria-label="Save changes and move to the next student"
      title="Save changes, then move to the next student"
      className={`${actionClass} w-full border-[#4F46E5] bg-[#4F46E5] text-white hover:bg-[#4338CA]`}
    >
      <Save className="h-4 w-4 shrink-0" />
      Save &amp; Next
      <ChevronRight className="h-3.5 w-3.5 shrink-0 opacity-80" />
    </button>
  );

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
            <div className="flex w-full flex-col gap-1.5">
              <div className="flex w-full items-stretch gap-1.5">
                <div className="min-w-0 flex-1">{keypad}</div>
                <div className="flex w-[88px] shrink-0 flex-col gap-1.5 sm:w-[96px]">
                  {navActions}
                </div>
              </div>
              <div className="border-t border-[#F1F5F9] pt-1.5">{saveAction}</div>
            </div>
          ) : (
            <div className="flex w-full flex-col gap-1.5">
              <div className="grid grid-cols-2 gap-1.5">{navActions}</div>
              {saveAction}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
