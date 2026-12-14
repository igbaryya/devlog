import { useEffect } from 'react';

const onMac = /Mac|iPhone|iPad/.test(navigator.platform);

export const SEARCH_SHORTCUT = onMac ? '⌘K' : 'Ctrl K';

/** Runs `onSearch` on ⌘K, or Ctrl+K where there is no ⌘, also while typing in a field. */
export function useSearchShortcut(onSearch: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(onMac ? e.metaKey : e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onSearch();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onSearch]);
}
