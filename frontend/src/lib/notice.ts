import { useSyncExternalStore } from 'react';

/** One short message at the bottom of the window: something failed, or finished out of sight. */
export type Notice = { id: number; text: string; tone: 'error' | 'info' };

const VISIBLE_MS = 6000;

let current: Notice | null = null;
let count = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function show(notice: Notice | null) {
  current = notice;
  clearTimeout(timer);
  if (notice) timer = setTimeout(show, VISIBLE_MS, null);
  listeners.forEach((listener) => listener());
}

export const notify = (text: string, tone: Notice['tone'] = 'info') => show({ id: ++count, text, tone });
export const notifyError = (err: unknown) => notify(err instanceof Error ? err.message : String(err), 'error');
export const dismissNotice = () => show(null);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export const useNotice = () => useSyncExternalStore(subscribe, () => current);
