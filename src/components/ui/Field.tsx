import { useId, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

type Common = {
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  dark?: boolean;
  className?: string;
};

function Wrap({
  id,
  label,
  error,
  hint,
  optional,
  dark,
  className = '',
  children,
}: Common & { id: string; children: ReactNode }) {
  return (
    <div className={className}>
      <label htmlFor={id} className={`field-label ${dark ? '!text-white/75' : ''}`}>
        {label}
        {optional && <span className={`ml-1.5 font-normal ${dark ? 'text-white/40' : 'text-ink/40'}`}>(optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-err`} className={`field-error ${dark ? '!text-red-300' : ''}`} role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={`mt-1.5 text-[0.75rem] ${dark ? 'text-white/45' : 'text-mist'}`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function TextField({
  value,
  onChange,
  type = 'text',
  placeholder,
  autoComplete,
  inputMode,
  suffix,
  compact,
  ...c
}: Common & {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'email' | 'tel' | 'numeric' | 'decimal';
  suffix?: string;
  compact?: boolean;
}) {
  const id = useId();
  return (
    <Wrap id={id} {...c}>
      <div className="relative">
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-invalid={!!c.error}
          aria-describedby={c.error ? `${id}-err` : c.hint ? `${id}-hint` : undefined}
          className={`field ${c.dark ? 'field-dark' : ''} ${compact ? 'field-compact' : ''} ${suffix ? (compact ? 'pr-9' : 'pr-12') : ''}`}
        />
        {suffix && (
          <span
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-sm ${compact ? 'right-3' : 'right-4'} ${c.dark ? 'text-white/40' : 'text-ink/40'}`}
          >
            {suffix}
          </span>
        )}
      </div>
    </Wrap>
  );
}

export function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  ...c
}: Common & { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  const id = useId();
  return (
    <Wrap id={id} {...c}>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={!!c.error}
        aria-describedby={c.error ? `${id}-err` : undefined}
        className={`field resize-none ${c.dark ? 'field-dark' : ''}`}
      />
    </Wrap>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ...c
}: Common & { value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder?: string }) {
  const id = useId();
  return (
    <Wrap id={id} {...c}>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={!!c.error}
          aria-describedby={c.error ? `${id}-err` : undefined}
          className={`field appearance-none pr-10 ${c.dark ? 'field-dark [&>option]:text-ink' : ''} ${value ? '' : c.dark ? 'text-white/40' : 'text-ink/45'}`}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`pointer-events-none absolute top-1/2 right-4 h-4 w-4 -translate-y-1/2 ${c.dark ? 'text-white/50' : 'text-ink/45'}`}
          aria-hidden
        />
      </div>
    </Wrap>
  );
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
export const isPhone = (v: string) => /^[+()\d\s-]{7,20}$/.test(v.trim()) && v.replace(/\D/g, '').length >= 7;
export const isPostal = (v: string) => /^[A-Za-z0-9][A-Za-z0-9\s-]{1,10}$/.test(v.trim());
