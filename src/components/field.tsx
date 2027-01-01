import type { ReactNode } from "react";

type Props = {
  id: string;
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  mode?: "decimal" | "numeric";
  type?: "text" | "date";
  placeholder?: string;
  hint?: ReactNode;
  error?: string;
  maxLength?: number;
  /** The latest date a date box offers. */
  max?: string;
};

export function Field({ id, label, value, onChange, mode, type = "text", placeholder, hint, error, maxLength, max }: Props) {
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className="fld">
      <label htmlFor={id}>{label}</label>
      <input
        className="box" id={id} type={type} inputMode={mode} placeholder={placeholder} value={value} maxLength={maxLength} max={max} autoComplete="off"
        aria-invalid={error ? true : undefined} aria-describedby={notes || undefined} onChange={(event) => onChange(event.target.value)}
      />
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {error && <span className="err" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

export const Optional = () => <span className="muted" style={{ fontWeight: 400 }}>(optional)</span>;

export const BAD_MONEY = "Enter an amount like 450 or 450.00.";
export const BAD_POINTS = "Enter a whole number, like 25,000.";
export const BAD_VALUE = "Enter cents per point, like 1.50.";
export const BAD_PAST_DATE = "Enter a date that isn't in the future.";
export const NOT_SAVED = "That didn't save. Try again.";
