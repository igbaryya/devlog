import type { ReactNode } from 'react';

export type SegmentOption<T extends string> = { value: T; label: string; icon?: ReactNode; iconOnly?: boolean };

/** A one-choice control as pills in a track. */
export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={option.label}
            title={option.iconOnly ? option.label : undefined}
            onClick={() => onChange(option.value)}
            className={`flex h-8 items-center gap-1.5 rounded-md text-sm transition-[background-color,color,box-shadow] duration-200 ${option.iconOnly ? 'px-2' : 'px-3'} ${
              active ? 'bg-card text-foreground shadow-card' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {option.icon}
            {!option.iconOnly && option.label}
          </button>
        );
      })}
    </div>
  );
}
