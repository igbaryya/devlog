import path from 'path';
import { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { createStore, type Store } from './store';
import { watchProjects, type ProjectWatcher } from './watcher';

declare module 'fastify' {
  interface FastifyInstance {
    store: Store;
    watcher: ProjectWatcher;
  }
}

/** The repository root, from both src/storage and dist/storage. */
const DEFAULT_DATA_DIR = path.resolve(__dirname, '../../..');

async function storageImpl(fastify: FastifyInstance, opts: { dataDir?: string }) {
  const root = path.resolve(opts.dataDir ?? process.env.DEVLOG_DATA_DIR ?? DEFAULT_DATA_DIR);
  const store = createStore(root);
  const watcher = watchProjects(store, (err) => fastify.log.error(err, 'Watching the projects folder failed'));

  fastify.decorate('store', store);
  fastify.decorate('watcher', watcher);
  fastify.addHook('onClose', async () => watcher.close());
}

export const storagePlugin = fp(storageImpl, { name: 'storage' });
