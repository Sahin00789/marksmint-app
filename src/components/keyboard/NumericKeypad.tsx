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
  | 'clear';

export interface NumericKeypadProps {
  onKey: (key: NumericKeypadKey) => void;
  disabled?: boolean;
}

const ROWS: NumericKeypadKey[][] = [
  ['7', '8', '9', 'backspace'],
  ['4', '5', '6', 'clear'],
  ['1', '2', '3', '.'],
];

/**
 * Large on-screen keypad for rapid marks entry.
 * No "Present" key — entering a mark already marks the student present.
 */
export function NumericKeypad({ onKey, disabled = false }: NumericKeypadProps) {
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
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => onKey('0')}
          className={`${keyClass} col-span-4 border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50`}
        >
          0
        </button>
      </div>
    </div>
  );
}
