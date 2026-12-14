import type { Overview } from '@/lib/api';

/** How much of the project's work is finished: done, then under way in a lighter step of the same colour, on the rest. */
export function TaskProgress({ counts }: { counts: Overview['counts'] }) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const moving = counts['in-progress'] + counts['in-review'];
  const percent = total ? Math.round((counts.done / total) * 100) : 0;
  const width = (n: number) => ({ width: `${(n / total) * 100}%` });
  const summary = [`${counts.done} of ${total} done`, moving && `${moving} under way`, counts.blocked && `${counts.blocked} blocked`].filter(Boolean).join(', ');

  return (
    <div>
      <p className="text-3xl font-semibold tracking-tight tabular-nums">{percent}%</p>
      <div role="img" aria-label={summary} className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-primary/12">
        {counts.done > 0 && <div className="rounded-full bg-primary transition-[width] duration-500 ease-settle" style={width(counts.done)} title={`${counts.done} done`} />}
        {moving > 0 && <div className="rounded-full bg-primary/45 transition-[width] duration-500 ease-settle" style={width(moving)} title={`${moving} under way`} />}
      </div>
      <p className="mt-2.5 text-sm text-muted-foreground">{total ? summary : 'No tasks yet'}</p>
    </div>
  );
}
