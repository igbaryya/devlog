import { randomUUID } from 'crypto';
import fs from 'fs/promises';
import path from 'path';

/**
 * The I/O layer: the only module that touches the disk. Everything DevLog knows is a Markdown file under `root`, and
 * every read goes to the file, so an edit made in a text editor is picked up like any other.
 */
export interface Store {
  root: string;
  absolute(file: string): string;
  /** null when the file doesn't exist. */
  read(file: string): Promise<string | null>;
  /** Replaces the whole file at once: a reader sees the old text or the new one, never half of it. */
  write(file: string, text: string): Promise<void>;
  append(file: string, text: string): Promise<void>;
  /** Names in a folder, or none when it doesn't exist. */
  list(dir: string): Promise<string[]>;
  /** False when the folder is already there. */
  createDir(dir: string): Promise<boolean>;
  move(from: string, to: string): Promise<void>;
  /** Runs read-modify-write sequences on the same key one at a time, in the order they were asked for. */
  withLock<T>(key: string, work: () => Promise<T>): Promise<T>;
}

const hasCode = (err: unknown, code: string) => (err as NodeJS.ErrnoException).code === code;

export function createStore(root: string): Store {
  const absolute = (file: string) => path.join(root, file);
  const queues = new Map<string, Promise<unknown>>();

  async function ensureParent(file: string) {
    await fs.mkdir(path.dirname(absolute(file)), { recursive: true });
  }

  return {
    root,
    absolute,

    async read(file) {
      try {
        return await fs.readFile(absolute(file), 'utf8');
      } catch (err) {
        if (hasCode(err, 'ENOENT')) return null;
        throw err;
      }
    },

    async write(file, text) {
      await ensureParent(file);
      const temporary = path.join(path.dirname(absolute(file)), `.${randomUUID()}.tmp`);
      await fs.writeFile(temporary, text, 'utf8');
      await fs.rename(temporary, absolute(file));
    },

    async append(file, text) {
      await ensureParent(file);
      await fs.appendFile(absolute(file), text, 'utf8');
    },

    async list(dir) {
      try {
        return (await fs.readdir(absolute(dir))).filter((name) => !name.startsWith('.')).sort();
      } catch (err) {
        if (hasCode(err, 'ENOENT')) return [];
        throw err;
      }
    },

    async createDir(dir) {
      await ensureParent(dir);
      try {
        await fs.mkdir(absolute(dir));
        return true;
      } catch (err) {
        if (hasCode(err, 'EEXIST')) return false;
        throw err;
      }
    },

    async move(from, to) {
      await ensureParent(to);
      await fs.rename(absolute(from), absolute(to));
    },

    withLock(key, work) {
      const previous = queues.get(key) ?? Promise.resolve();
      const current = previous.then(work, work);
      const settled = current.catch(() => undefined);
      queues.set(key, settled);
      settled.then(() => {
        if (queues.get(key) === settled) queues.delete(key);
      });
      return current;
    },
  };
}
