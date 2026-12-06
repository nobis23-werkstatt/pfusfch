import { useState, type CSSProperties, type ReactNode } from 'react';
import { num, parseNumber } from '../lib/format';

export type Tone = 'lime' | 'emerald' | 'amber' | 'coral' | 'neutral';

const TONE_VAR: Record<Tone, string> = {
  lime: 'var(--color-lime)',
  emerald: 'var(--color-emerald)',
  amber: 'var(--color-amber)',
  coral: 'var(--color-coral)',
  neutral: 'var(--color-fg)',
};

const TONE_TEXT: Record<Tone, string> = {
  lime: 'text-lime',
  emerald: 'text-emerald',
  amber: 'text-amber',
  coral: 'text-coral',
  neutral: 'text-fg',
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

interface NumberInputProps {
  id: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  digits?: number;
  className?: string;
  'aria-label'?: string;
}

/** Zahlenfeld mit deutscher Schreibweise. Rechnet schon beim Tippen mit. */
export function NumberInput({ id, value, onChange, min, max, digits = 0, className = '', ...rest }: NumberInputProps) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      id={id}
      type="text"
      inputMode={digits > 0 ? 'decimal' : 'numeric'}
      autoComplete="off"
      enterKeyHint="done"
      className={`field num text-right ${className}`}
      value={draft ?? num(value, digits)}
      onFocus={(e) => {
        setDraft(num(value, digits));
        requestAnimationFrame(() => e.target.select());
      }}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = parseNumber(e.target.value);
        if (Number.isFinite(n)) onChange(clamp(n, min, max));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      {...rest}
    />
  );
}

interface SliderFieldProps {
  id: string;
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  step: number;
  unit: string;
  digits?: number;
  tone?: Tone;
  /** das Zahlenfeld darf über den Regler hinausgehen */
  hardMax?: number;
  hint?: ReactNode;
}

/** Regler und Zahlenfeld für denselben Wert. */
export function SliderField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step,
  unit,
  digits = 0,
  tone = 'lime',
  hardMax,
  hint,
}: SliderFieldProps) {
  const p = max > min ? clamp(((value - min) / (max - min)) * 100, 0, 100) : 0;
  const style = { '--p': p, '--accent': TONE_VAR[tone] } as CSSProperties;
  return (
    <div className="flex flex-col">
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="label pb-2">
          {label}
        </label>
        <div className="flex items-center gap-2">
          <NumberInput
            id={`${id}-num`}
            aria-label={`${label} als Zahl`}
            value={value}
            onChange={onChange}
            min={min}
            max={hardMax ?? max}
            digits={digits}
            className="w-28"
          />
          <span className="num w-7 text-sm text-dim">{unit}</span>
        </div>
      </div>
      <input
        id={id}
        type="range"
        className="ff-range"
        style={style}
        min={min}
        max={max}
        step={step}
        value={clamp(value, min, max)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint ? <p className="-mt-1 text-xs leading-relaxed text-dim">{hint}</p> : null}
    </div>
  );
}

interface StatProps {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
  size?: 'md' | 'lg';
}

export function Stat({ label, value, sub, tone = 'neutral', size = 'md' }: StatProps) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="label">{label}</span>
      <span
        className={`num font-semibold leading-none ${TONE_TEXT[tone]} ${
          size === 'lg' ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl'
        }`}
      >
        {value}
      </span>
      {sub ? <span className="num text-xs leading-snug text-dim">{sub}</span> : null}
    </div>
  );
}

interface SwitchProps {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="grid h-11 w-12 shrink-0 place-items-center"
    >
      <span
        className={`relative h-5 w-10 rounded-full border transition-colors ${
          checked ? 'border-amber bg-amber/20' : 'border-lime bg-lime/15'
        }`}
      >
        <span
          className={`absolute top-0.5 size-3.5 rounded-full transition-all ${
            checked ? 'left-[1.3rem] bg-amber' : 'left-0.5 bg-lime'
          }`}
        />
      </span>
    </button>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded border border-edge bg-ink p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`num min-h-10 rounded-sm px-3 text-xs uppercase tracking-widest transition-colors ${
            o.value === value ? 'bg-lime font-semibold text-ink' : 'text-dim hover:text-fg'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
