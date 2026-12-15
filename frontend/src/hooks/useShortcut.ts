import { useEffect } from 'react';

const onMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** How a shortcut is written on this computer: ⌘K, or Ctrl K where there is no ⌘. */
export const shortcutLabel = (key: string) => (onMac ? `⌘${key}` : `Ctrl ${key}`);

/** Runs `onPress` on ⌘ and the key, or Ctrl where there is no ⌘, also while typing in a field. */
export function useShortcut(key: string, onPress: () => void) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== key || !(onMac ? e.metaKey : e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      onPress();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [key, onPress]);
}
