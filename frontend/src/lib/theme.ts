import { useSyncExternalStore } from 'react';

/**
 * The colour theme. The choice is kept per browser in localStorage and applied as `data-theme` on <html>,
 * which index.css keys the dark token set on. index.html applies it before first paint so there is no flash.
 */
export type ThemePreference = 'light' | 'dark' | 'system';
export type Theme = 'light' | 'dark';

/** Keep in sync with the inline script in index.html. */
const STORAGE_KEY = 'devlog-theme';
/** Follows the computer unless chosen otherwise. */
const DEFAULT_PREFERENCE: ThemePreference = 'system';

const systemLight = window.matchMedia('(prefers-color-scheme: light)');
const listeners = new Set<() => void>();

function readPreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') return stored;
  } catch { /* storage blocked: fall back to the default */ }
  return DEFAULT_PREFERENCE;
}

let preference = readPreference();

export function resolveTheme(pref: ThemePreference): Theme {
  if (pref === 'system') return systemLight.matches ? 'light' : 'dark';
  return pref;
}

function apply() {
  const root = document.documentElement;
  const next = resolveTheme(preference);
  if (root.dataset.theme === next) return;
  // Swap without the hover/colour transitions, or every card fades at its own speed.
  root.classList.add('theme-switching');
  root.dataset.theme = next;
  void root.offsetWidth; // flush styles while transitions are off
  requestAnimationFrame(() => root.classList.remove('theme-switching'));
}

function notify() {
  apply();
  listeners.forEach((listener) => listener());
}

export function setThemePreference(next: ThemePreference) {
  preference = next;
  try { localStorage.setItem(STORAGE_KEY, next); } catch { /* still applies for this tab */ }
  notify();
}

systemLight.addEventListener('change', () => {
  if (preference === 'system') notify();
});

// Another DevLog tab changed the theme.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY) return;
  preference = readPreference();
  notify();
});

apply();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useThemePreference(): ThemePreference {
  return useSyncExternalStore(subscribe, () => preference);
}
