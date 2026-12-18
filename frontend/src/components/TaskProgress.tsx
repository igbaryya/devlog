import type { Overview } from '@/lib/api';
import { percent, progressOf } from '@/lib/tasks';

/** How much of the project's work is finished: done, then under way in a lighter step of the same colour, on the rest. */
export function TaskProgress({ counts }: { counts: Overview['counts'] }) {
  const { total, done, moving, summary } = progressOf(counts);
  const width = (n: number) => ({ width: `${percent(n, total)}%` });

  return (
    <div>
      <p className="text-3xl font-semibold tracking-tight tabular-nums">{Math.round(percent(done, total))}%</p>
      <div role="img" aria-label={summary} className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-primary/12">
        {done > 0 && <div className="rounded-full bg-primary transition-[width] duration-500 ease-settle" style={width(done)} title={`${done} done`} />}
        {moving > 0 && <div className="rounded-full bg-primary/45 transition-[width] duration-500 ease-settle" style={width(moving)} title={`${moving} under way`} />}
      </div>
      <p className="mt-2.5 text-sm text-muted-foreground">{total ? summary : 'No tasks yet'}</p>
    </div>
  );
}
