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

/**
 * Large on-screen keypad for rapid marks entry.
 * No "Present" key — entering a mark already marks the student present.
 */
export function NumericKeypad({ onKey, disabled = false }: NumericKeypadProps) {
  const keyClass =
    'flex min-h-10 items-center justify-center rounded-lg border text-base font-extrabold transition-colors active:scale-[0.97] disabled:opacity-40 touch-manipulation select-none sm:text-lg';

  const renderKey = (key: NumericKeypadKey, spanClass = '') => {
    const label = key === 'backspace' ? '\u232B' : key === 'clear' ? 'C' : key;
    const ariaLabel =
      key === 'backspace'
        ? 'Delete last digit'
        : key === 'clear'
          ? 'Clear field'
          : key === '.'
            ? 'Decimal point'
            : `Digit ${key}`;

    return (
      <button
        key={key}
        type="button"
        disabled={disabled}
        onClick={() => onKey(key)}
        aria-label={ariaLabel}
        className={`${keyClass} ${spanClass} ${
          key === 'backspace' || key === 'clear'
            ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
            : 'border-[#CBD5E1] bg-white text-[#0F172A] hover:bg-slate-50'
        }`}
      >
        {label}
      </button>
    );
  };

  return (
    <div
      role="group"
      aria-label="Numeric marks keypad"
      className="grid w-full max-w-full grid-cols-4 gap-1.5 sm:w-[248px]"
    >
      {renderKey('7')}
      {renderKey('8')}
      {renderKey('9')}
      {renderKey('backspace', 'row-span-2')}

      {renderKey('4')}
      {renderKey('5')}
      {renderKey('6')}

      {renderKey('1')}
      {renderKey('2')}
      {renderKey('3')}
      {renderKey('clear', 'row-span-2')}

      {renderKey('.')}
      {renderKey('0', 'col-span-2')}
    </div>
  );
}
