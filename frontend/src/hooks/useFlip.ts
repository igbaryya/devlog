import { useLayoutEffect, useRef, type RefObject } from 'react';

type Point = { x: number; y: number };

const DURATION_MS = 280;
const EASING = 'cubic-bezier(0.22, 0.8, 0.28, 1)';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/**
 * Glides every `data-flip` element in `root` from where it was to where a render put it, also from one parent to another
 * (an element is recognised by its data-flip value). `root` has to be positioned, because places are measured from it.
 */
export function useFlip(root: RefObject<HTMLElement | null>) {
  const previous = useRef({ windowWidth: window.innerWidth, places: new Map<string, Point>() });

  useLayoutEffect(() => {
    const container = root.current;
    if (!container) return;
    const resized = previous.current.windowWidth !== window.innerWidth;
    const places = new Map<string, Point>();

    container.querySelectorAll<HTMLElement>('[data-flip]').forEach((element) => {
      if (!element.offsetWidth) return;
      const id = element.dataset.flip!;
      const place = placeIn(container, element);
      const before = previous.current.places.get(id);
      places.set(id, place);
      if (before && !resized && !reducedMotion.matches) glide(element, { x: before.x - place.x, y: before.y - place.y });
    });
    previous.current = { windowWidth: window.innerWidth, places };
  });
}

/** Where the layout puts an element: unlike its bounding box, this ignores animations that are still running. */
function placeIn(container: HTMLElement, element: HTMLElement): Point {
  const place = { x: 0, y: 0 };
  for (let at: HTMLElement | null = element; at && at !== container; at = at.offsetParent as HTMLElement | null) {
    place.x += at.offsetLeft;
    place.y += at.offsetTop;
  }
  return place;
}

function glide(element: HTMLElement, moved: Point) {
  if (!moved.x && !moved.y) return;
  // Moved again in the middle of a glide: go on from where it is on screen.
  const { e, f } = new DOMMatrixReadOnly(getComputedStyle(element).transform);
  const from = `translate(${moved.x + e}px, ${moved.y + f}px)`;
  element.animate([{ transform: from, zIndex: 10 }, { transform: 'none', zIndex: 10 }], { duration: DURATION_MS, easing: EASING });
}
