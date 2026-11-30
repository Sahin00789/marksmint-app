export type NumericKeypadKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '.'
  | 'backspace'
  | 'clear'
  | 'full'
  | 'copy';

export interface NumericKeypadProps {
  onKey: (key: NumericKeypadKey) => void;
  disabled?: boolean;
  canCopy?: boolean;
}

const ROWS: NumericKeypadKey[][] = [
  ['7', '8', '9', 'backspace'],
  ['4', '5', '6', 'clear'],
  ['1', '2', '3', '.'],
];

/**
 * Large on-screen keypad for rapid marks entry.
 * No "Present" key — entering a mark already marks the student present.
 * `FULL` fills the component maximum, `COPY` reuses the previous student's
 * mark for the same evaluation.
 */
export function NumericKeypad({ onKey, disabled = false, canCopy = false }: NumericKeypadProps) {
  const keyClass =
    'flex h-10 items-center justify-center rounded-lg border text-base font-extrabold transition-colors active:scale-[0.97] disabled:opacity-40 touch-manipulation select-none sm:text-lg';

  return (
    <div
      role="group"
      aria-label="Numeric marks keypad"
      className="w-full max-w-full space-y-1.5 sm:w-[248px]"
    >
      {ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className="grid grid-cols-4 gap-1.5">
          {row.map((key) => (
            <button
              key={key}
              type="button"
              disabled={disabled}
              onClick={() => onKey(key)}
              aria-label={
                key === 'backspace'
                  ? 'Delete last digit'
                  : key === 'clear'
                    ? 'Clear field'
                    : key === '.'
                      ? 'Decimal point'
                      : key === 'full'
                        ? 'Fill full marks'
                        : key === 'copy'
                          ? 'Copy previous mark'
                          : `Digit ${key}`
              }
              className={`${keyClass} ${
                key === 'backspace' || key === 'clear'
                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50'
              }`}
            >
              {key === 'backspace' ? '\u232B' : key === 'clear' ? 'C' : key}
            </button>
          ))}
        </div>
      ))}
      <div className="grid grid-cols-4 gap-1">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onKey('0')}
          className={`${keyClass} col-span-2 border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50`}
        >
          0
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={() => onKey('full')}
          aria-label="Fill full marks for this evaluation"
          title="Fill full marks for this evaluation"
          className={`${keyClass} border-teal-200 bg-teal-50 !text-[10px] font-extrabold tracking-wide text-[#0F766E] hover:bg-teal-100 sm:!text-[11px]`}
        >
          FULL
        </button>
        <button
          type="button"
          disabled={disabled || !canCopy}
          onClick={() => onKey('copy')}
          aria-label="Copy previous student's mark for this evaluation"
          title="Copy previous student's mark for this evaluation"
          className={`${keyClass} border-indigo-200 bg-indigo-50 !text-[10px] font-extrabold tracking-wide text-[#4338CA] hover:bg-indigo-100 sm:!text-[11px]`}
        >
          COPY
        </button>
      </div>
    </div>
  );
}
