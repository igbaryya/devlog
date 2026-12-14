/** Paper marbling: drops of ink let fall on water, each pushing aside what already floats there, then drawn into waves. */

type Point = readonly [x: number, y: number];
type Drop = { center: Point; radius: number };
/** `inked` is false for a drop of clear water, which is what parts the ink into rings. */
export type Ring = { path: string; inked: boolean };

/** Enough for a smooth outline at the size of a window. */
const POINTS = 140;

/**
 * Where a point ends up when `drop` lands. Ink doesn't compress, so a circle of the drop's area has to open up inside
 * everything around its centre: a point at distance d moves out to √(d² + r²), and every shape keeps its area.
 */
function pushed([x, y]: Point, { center: [cx, cy], radius }: Drop): Point {
  const [dx, dy] = [x - cx, y - cy];
  const stretch = Math.sqrt(1 + radius ** 2 / (dx ** 2 + dy ** 2));
  return [cx + dx * stretch, cy + dy * stretch];
}

/** A slow current through the water. Sideways by height and then up by width, so it bends shapes without changing their area either. */
function drifted([x, y]: Point): Point {
  const across = x + 46 * Math.sin(y / 118) + 18 * Math.sin(y / 47 + 1);
  return [across, y + 34 * Math.sin(across / 164 + 2)];
}

const circle = ({ center: [cx, cy], radius }: Drop): Point[] =>
  Array.from({ length: POINTS }, (_, i) => {
    const angle = (i / POINTS) * 2 * Math.PI;
    return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
  });

const toPath = (outline: Point[]) => `M${outline.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

/**
 * What letting drops fall on `centers` leaves, in the order to paint it: a drop covers only the place it opened for itself.
 * `radii` is one drop on every centre per round, first ink, then water, then ink again.
 */
export function marble(centers: Point[], radii: number[]): Ring[] {
  const drops = radii.flatMap((radius, round) => centers.map((center) => ({ center, radius, inked: round % 2 === 0 })));
  return drops.map((drop, i) => ({
    path: toPath(circle(drop).map((point) => drifted(drops.slice(i + 1).reduce(pushed, point)))),
    inked: drop.inked,
  }));
}
