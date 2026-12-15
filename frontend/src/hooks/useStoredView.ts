import { useState } from 'react';

function readView<T extends string>(key: string, views: { value: T }[]): T {
  const first = views[0].value;
  try { return views.find(({ value }) => value === localStorage.getItem(key))?.value ?? first; } catch { return first; }
}

/** Which of its views a page shows, remembered in this browser. The first one until another is chosen. */
export function useStoredView<T extends string>(key: string, views: { value: T }[]): [T, (view: T) => void] {
  const [view, setView] = useState(() => readView(key, views));

  const changeView = (next: T) => {
    setView(next);
    try { localStorage.setItem(key, next); } catch { /* still applies for this visit */ }
  };

  return [view, changeView];
}
