import { useState } from 'react';

function readHidden(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** For a card that comes back now and then: hiding it hides the one called `name`, and the next one shows again. Kept in this browser under `key`. */
export function useHidden(key: string, name: string): [hidden: boolean, hide: () => void] {
  const [hidden, setHidden] = useState(() => readHidden(key));

  const hide = () => {
    setHidden(name);
    try { localStorage.setItem(key, name); } catch { /* still hidden for this visit */ }
  };

  return [hidden === name, hide];
}
