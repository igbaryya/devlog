import { Link } from 'react-router-dom';
import { Annoyed, Frown, Laugh, Meh, Smile, type LucideIcon } from 'lucide-react';
import type { Overview } from '@/lib/api';
import { averageSatisfaction, SATISFACTION, satisfactionOf } from '@/lib/checkIn';
import { formatFullDay, formatShortDay } from '@/lib/time';

const FACES: Record<number, LucideIcon> = { 1: Frown, 2: Annoyed, 3: Meh, 4: Smile, 5: Laugh };
const COLORS: Record<number, string> = { 1: 'bg-feel-1', 2: 'bg-feel-2', 3: 'bg-feel-3', 4: 'bg-feel-4', 5: 'bg-feel-5' };

export function SatisfactionFace({ value, size = 24 }: { value: number; size?: number }) {
  const Face = FACES[value];
  return <Face aria-hidden size={size} strokeWidth={1.75} />;
}

/** One face out of five, as radio buttons: arrow keys move between them. */
export function SatisfactionPicker({ value, onChange }: { value: number | null; onChange: (value: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">How satisfied are you with it?</legend>
      <div className="flex gap-2">
        {SATISFACTION.map((step) => (
          <label
            key={step.value}
            className="group flex flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-border px-1 py-3 text-center text-xs text-muted-foreground transition-colors hover:bg-muted has-checked:border-primary/45 has-checked:bg-primary/8 has-checked:font-medium has-checked:text-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary/60"
          >
            <input type="radio" name="satisfaction" required value={step.value} checked={value === step.value} onChange={() => onChange(step.value)} className="sr-only" />
            <span className="transition-transform duration-200 ease-settle group-has-checked:scale-115 group-has-checked:text-primary">
              <SatisfactionFace value={step.value} size={26} />
            </span>
            {step.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

type StripProps = {
  days: Overview['lastDays'];
  /** The day the overview shows, outlined. */
  selected: string;
  /** Where a day leads. */
  pathOf: (day: string) => string;
};

/** How the last days felt, one cell a day: warm for a rough one, cool for a good one, an outline where nothing was said. Each opens its day. */
export function SatisfactionStrip({ days, selected, pathOf }: StripProps) {
  const rated = days.filter(({ satisfaction }) => satisfaction).length;
  return (
    <div>
      <ol className="flex gap-0.5">
        {days.map(({ date, satisfaction }) => {
          const name = `${formatFullDay(date)}: ${satisfactionOf(satisfaction)?.label ?? 'not rated'}`;
          return (
            <li key={date} className="flex-1">
              <Link
                to={pathOf(date)}
                title={name}
                aria-label={name}
                aria-current={date === selected ? 'date' : undefined}
                className={`block h-8 rounded-sm outline-offset-2 transition-colors hover:outline-2 hover:outline-primary/40 aria-[current=date]:outline-2 aria-[current=date]:outline-primary ${
                  satisfaction ? COLORS[satisfaction] : 'border border-dashed border-input'
                }`}
              />
            </li>
          );
        })}
      </ol>
      <div aria-hidden className="mt-1.5 flex justify-between text-xs text-muted-foreground">
        <span>{formatShortDay(days[0].date)}</span>
        <span>Today</span>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        {averageSatisfaction(days)?.label} on average, over {rated} {rated === 1 ? 'day' : 'days'}
      </p>
      <Scale />
    </div>
  );
}

/** What the colours mean. */
function Scale() {
  return (
    <div aria-hidden className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
      {SATISFACTION[0].label}
      <span className="flex gap-0.5">
        {SATISFACTION.map(({ value }) => <span key={value} className={`h-2 w-4 rounded-xs ${COLORS[value]}`} />)}
      </span>
      {SATISFACTION.at(-1)!.label}
    </div>
  );
}
