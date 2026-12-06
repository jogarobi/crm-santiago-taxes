'use client';

import { Input } from '@/components/ui/input';

/** Six-digit one-time code field. Calls onComplete when six digits are in. */
export function CodeInput({
  value,
  onChange,
  onComplete,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <Input
      inputMode='numeric'
      autoComplete='one-time-code'
      autoFocus
      maxLength={6}
      placeholder='123456'
      aria-label='6-digit code'
      disabled={disabled}
      value={value}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
        onChange(digits);
        if (digits.length === 6) onComplete?.(digits);
      }}
      className='h-12 text-center font-mono text-xl tracking-[0.5em]'
    />
  );
}
