import { useState } from 'react';

interface StockEditorProps {
  stock: number;
  onChange: (stock: number) => Promise<void> | void;
  disabled?: boolean;
  step?: number;
  unit?: string;
}

export function StockEditor({
  stock,
  onChange,
  disabled,
  step = 1,
  // unit = 'u.',
}: StockEditorProps) {
  // In-flight guard: the PATCH is absolute (not $inc), so a second click
  // while one update is running would send the same absolute value again
  // and clobber the first write (last-write-wins lost update). Await the
  // parent's save and keep both buttons disabled until it completes.
  const [busy, setBusy] = useState(false);

  const run = async (next: number) => {
    if (busy || disabled) return;
    setBusy(true);
    try {
      await onChange(next);
    } finally {
      setBusy(false);
    }
  };

  const handleDecrement = () => {
    if (stock <= 0) return;
    void run(Math.max(0, stock - step));
  };

  const handleIncrement = () => {
    void run(stock + step);
  };

  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}
    >
      <button
        onClick={handleDecrement}
        disabled={disabled || busy || stock <= 0}
        style={{
          width: 28,
          height: 28,
          borderRadius: 'var(--radius-sm)',
          border: '1.5px solid rgba(218, 193, 184, 0.4)',
          background: 'none',
          cursor: stock > 0 && !disabled && !busy ? 'pointer' : 'not-allowed',
          fontFamily: 'var(--font-body)',
          fontSize: '1rem',
          fontWeight: 700,
          color:
            stock > 0
              ? 'var(--color-text-primary)'
              : 'var(--color-text-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: stock <= 0 || disabled || busy ? 0.4 : 1,
        }}
      >
        −
      </button>
      {/* <span
        style={{
          fontFamily: 'var(--font-body)',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: stock === 0 ? 'var(--color-warning)' : 'var(--color-text-primary)',
          minWidth: '40px',
          textAlign: 'center',
        }}
      >
        {stock} {unit}
      </span> */}
      <button
        onClick={handleIncrement}
        disabled={disabled || busy}
        style={{
          width: 28,
          height: 28,
          borderRadius: 'var(--radius-sm)',
          border: '1.5px solid rgba(218, 193, 184, 0.4)',
          background: 'none',
          cursor: disabled || busy ? 'not-allowed' : 'pointer',
          fontFamily: 'var(--font-body)',
          fontSize: '1rem',
          fontWeight: 700,
          color: 'var(--color-text-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        +
      </button>
    </div>
  );
}
