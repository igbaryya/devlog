import type { ReactNode } from 'react';

/** Keeps what can get long to a height, and scrolls it there (`ghost-scroll` in index.css). It reaches a little past both sides,
 * so the scrollbar and a row that lights up have room. */
export function GhostScroll({ height, children }: { height: 'max-h-60' | 'max-h-96'; children: ReactNode }) {
  return <div className={`-mx-3 ghost-scroll px-3 ${height}`}>{children}</div>;
}
