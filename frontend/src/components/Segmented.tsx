import type { CSSProperties, ReactNode } from 'react';
import { SegmentedControl } from 'glisse';

export type SegmentOption<T extends string> = { value: T; label: string; icon?: ReactNode; iconOnly?: boolean };

/** Glisse gives every option the same width, meant for words. */
const ICON_WIDTH = { '--lg-tab-width': '2.5rem' } as CSSProperties;

/** A one-choice control: a glass thumb over the chosen option, which can also be dragged. */
export function Segmented<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
}) {
  const items = options.map((option) => ({
    value: option.value,
    label: (
      <span className="flex items-center justify-center gap-1.5" title={option.iconOnly ? option.label : undefined}>
        {option.icon}
        <span className={option.iconOnly ? 'sr-only' : ''}>{option.label}</span>
      </span>
    ),
  }));
  return (
    <SegmentedControl
      aria-label={label}
      size="md"
      value={value}
      items={items}
      onValueChange={(next) => onChange(next as T)}
      style={options.every((option) => option.iconOnly) ? ICON_WIDTH : undefined}
    />
  );
}
