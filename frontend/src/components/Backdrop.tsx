import { marble } from '@/lib/marbling';

const WIDTH = 1600;
const HEIGHT = 1000;
/** Off the middle of the page, where the reading happens: under the sidebar, and out past the right edge. */
const CENTERS = [[70, 780], [1560, 90], [1220, 1120]] as const;
/** Ink and water in turn. Uneven on purpose: equal drops make stripes. */
const RADII = [70, 150, 110, 70, 46, 170, 130, 90, 60, 150, 160, 60, 40, 120, 130, 90];
const RINGS = marble([...CENTERS], RADII);

/** Ink thins as it is pushed out, and the first drops have been pushed the furthest. */
const spread = (i: number) => 0.2 + 0.8 * (i / RINGS.length);

/** Marbled paper behind the whole app, like the endpapers of a bound journal. It is also what the glass has to bend. */
export function Backdrop() {
  return (
    <svg aria-hidden viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="xMidYMid slice" className="pointer-events-none fixed inset-0 -z-10 size-full print:hidden">
      {RINGS.map(({ path, inked }, i) => (
        <path key={i} d={path} className={inked ? 'fill-ink' : 'fill-background'} opacity={inked ? spread(i) : 1} />
      ))}
    </svg>
  );
}
