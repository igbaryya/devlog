import fs from 'fs';
import os from 'os';
import path from 'path';
import { FastifyInstance } from 'fastify';
import { buildApp } from '../app';
import { LOCAL_HEADER } from '../plugins/localGuard';
import { createProjectSchema } from '../schemas/projects';
import { createProject } from '../services/projects';
import { createStore, type Store } from '../storage/store';

/** Every test gets a throwaway data folder, never the real projects/. */
export const tempDataDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'devlog-test-'));

export async function buildTestApp(dataDir = tempDataDir()): Promise<FastifyInstance> {
  const app = await buildApp({ logger: false, dataDir });
  await app.ready();
  return app;
}

/** A store with one project, "devlog", in it. */
export async function storeWithProject(): Promise<Store> {
  const store = createStore(tempDataDir());
  await createProject(store, createProjectSchema.parse({ name: 'DevLog', slug: 'devlog' }));
  return store;
}

/** Headers the local frontend sends on writes. */
export const LOCAL_WRITE = { [LOCAL_HEADER]: '1' };
