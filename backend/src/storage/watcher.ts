import fs from 'fs';
import type { Store } from './store';
import { PROJECTS_DIR } from './paths';

const SETTLE_MS = 80;

export type ProjectListener = (slug: string) => void;

/**
 * Tells open pages that a project's files changed. It watches the files themselves, so one mechanism covers the web
 * portal, agents on MCP and a text editor. A burst of writes to one project becomes one notification.
 */
export function watchProjects(store: Store, onError: (err: unknown) => void) {
  const listeners = new Set<ProjectListener>();
  const pending = new Map<string, NodeJS.Timeout>();

  const notify = (slug: string) => {
    pending.delete(slug);
    listeners.forEach((listener) => listener(slug));
  };

  fs.mkdirSync(store.absolute(PROJECTS_DIR), { recursive: true });
  const watcher = fs.watch(store.absolute(PROJECTS_DIR), { recursive: true }, (_event, file) => {
    const slug = file?.split(/[\\/]/)[0];
    if (!slug || slug.startsWith('.') || file?.endsWith('.tmp')) return;
    clearTimeout(pending.get(slug));
    pending.set(slug, setTimeout(notify, SETTLE_MS, slug));
  });
  watcher.on('error', onError);

  return {
    subscribe(listener: ProjectListener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close() {
      watcher.close();
      pending.forEach((timer) => clearTimeout(timer));
      listeners.clear();
    },
  };
}

export type ProjectWatcher = ReturnType<typeof watchProjects>;
