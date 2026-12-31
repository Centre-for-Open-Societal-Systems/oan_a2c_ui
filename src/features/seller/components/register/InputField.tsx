import { useKnownText } from '@/i18n/useKnownText';
import React from 'react';

// `| undefined` is explicit on the optional props rather than relying on `?`
// alone. Under `exactOptionalPropertyTypes` those mean different things: `?` on
// its own permits the prop being *absent*, but not being passed an explicit
// `undefined`. Every call site reads its value out of an errors/hints record,
// and `noUncheckedIndexedAccess` types that lookup as `string | undefined` — so
// without this, the ordinary way to use this component does not type-check.
interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  required?: boolean | undefined;
  hint?: string | undefined;
  error?: string | undefined;
  className?: string | undefined;
}

export function InputField({ 
  label, 
  required = false, 
  hint, 
  error,
  className = "",
  ...props 
}: InputFieldProps) {
  const known = useKnownText();
  return (
    <div className={`space-y-1.5 flex flex-col ${className}`}>
      <label className="text-[14px] font-semibold text-ink-mid">
        {known(label)} {required && <span className="text-red-500">*</span>}
      </label>
      <input
        autoComplete="off"
        {...props}
        className={`w-full px-3 py-2.5 bg-white border ${error ? 'border-red-500' : 'border-line-strong'} rounded-lg text-[14px] text-ink focus:outline-none focus:ring-2 focus:ring-brand-green/20 focus:border-brand-green transition-all placeholder:text-subtle`}
      />
      {error ? (
        <span className="text-[12px] text-red-500">{known(error)}</span>
      ) : (
        hint && <span className="text-[12px] text-muted">{known(hint)}</span>
      )}
    </div>
  );
}
