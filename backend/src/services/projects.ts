import os from 'os';
import path from 'path';
import type { CreateProjectInput, UpdateProjectInput } from '../schemas/projects';
import { parseDocument, renderDocument, type Metadata } from '../storage/frontmatter';
import { PROJECTS_DIR, TRASH_DIR, projectDir, projectFile } from '../storage/paths';
import type { Store } from '../storage/store';
import { localDate } from '../utils/dates';
import { badRequest, conflict, notFound } from '../utils/errors';

export interface Project {
  slug: string;
  name: string;
  description: string;
  created: string;
  paths: string[];
  /** Names that mean the same in this project, such as [Jenkins, build server]. Search finds each by the others. */
  words: string[][];
  /** What this project's task IDs start with. */
  taskPrefix: string;
}

/** `data` is the file's frontmatter as it is, with whatever was added to it by hand. */
type StoredProject = { data: Metadata; project: Project };

const TITLE = /^# .*(?:\n+|$)/;

export const taskPrefix = (slug: string) => slug.slice(0, 3).toUpperCase();

function toProject(slug: string, data: Metadata, body: string): Project {
  return {
    slug,
    name: String(data.name ?? slug),
    description: body.replace(TITLE, '').trim(),
    created: String(data.created ?? ''),
    paths: Array.isArray(data.paths) ? data.paths.map(String) : [],
    words: toWordLists(data.words),
    taskPrefix: taskPrefix(slug),
  };
}

export const toWordLists = (value: unknown): string[][] =>
  Array.isArray(value) ? value.filter(Array.isArray).map((list) => list.map(String)).filter((list) => list.length > 1) : [];

async function readProject(store: Store, slug: string): Promise<StoredProject | null> {
  const file = projectFile(slug);
  const text = await store.read(file);
  if (text === null) return null;
  const { data, body } = parseDocument(text, file);
  return { data, project: toProject(slug, data, body) };
}

async function requireProject(store: Store, slug: string) {
  const found = await readProject(store, slug);
  if (!found) throw notFound(`Project "${slug}"`);
  return found;
}

/** `data` carries whatever else is in the file's frontmatter, so fields added by hand survive a save. */
async function writeProject(store: Store, data: Metadata, project: Project) {
  const { slug, name, created, paths, words, description } = project;
  const metadata = { ...data, name, slug, created, paths, words: words.length ? words : undefined };
  await store.write(projectFile(slug), renderDocument(metadata, `# ${name}\n\n${description}`));
}

export async function listProjects(store: Store): Promise<Project[]> {
  const found = await Promise.all((await store.list(PROJECTS_DIR)).map((slug) => readProject(store, slug)));
  return found.flatMap((entry) => (entry ? [entry.project] : [])).sort((a, b) => a.name.localeCompare(b.name));
}

export async function getProject(store: Store, slug: string): Promise<Project> {
  return (await requireProject(store, slug)).project;
}

export async function createProject(store: Store, input: CreateProjectInput): Promise<Project> {
  const project: Project = { ...input, paths: input.paths.map(resolveFolder), words: [], created: localDate(), taskPrefix: taskPrefix(input.slug) };
  if (!(await store.createDir(projectDir(input.slug)))) throw conflict(`A project with the slug "${input.slug}" already exists`);
  await writeProject(store, {}, project);
  return project;
}

/** The only way a project's file changes: read, change and write back while holding the project's lock. */
export function changeProject(store: Store, slug: string, change: (stored: StoredProject) => StoredProject): Promise<Project> {
  return store.withLock(slug, async () => {
    const { data, project } = change(await requireProject(store, slug));
    await writeProject(store, data, project);
    return project;
  });
}

export const updateProject = (store: Store, slug: string, patch: UpdateProjectInput): Promise<Project> =>
  changeProject(store, slug, ({ data, project }) => ({
    data,
    project: { ...project, ...patch, paths: patch.paths?.map(resolveFolder) ?? project.paths },
  }));

/** Moves the project's folder to trash/ instead of erasing it, so a mistaken delete is undone by moving it back. */
export function deleteProject(store: Store, slug: string): Promise<{ movedTo: string }> {
  return store.withLock(slug, async () => {
    await requireProject(store, slug);
    const target = `${TRASH_DIR}/${slug}-${new Date().toISOString().replace(/[:.]/g, '-')}`;
    await store.move(projectDir(slug), target);
    return { movedTo: store.absolute(target) };
  });
}

/** The project developed in `cwd`: the one whose folder contains it, the deepest folder winning. */
export function matchProject(projects: Project[], cwd: string): Project | null {
  const target = resolveFolder(cwd);
  const matches = projects.flatMap((project) => project.paths.filter((folder) => contains(folder, target)).map((folder) => ({ project, folder })));
  return matches.sort((a, b) => b.folder.length - a.folder.length)[0]?.project ?? null;
}

const contains = (folder: string, target: string) => target === folder || target.startsWith(folder.endsWith(path.sep) ? folder : folder + path.sep);

function resolveFolder(folder: string): string {
  const expanded = folder.replace(/^~(?=$|[\\/])/, os.homedir());
  if (!path.isAbsolute(expanded)) throw badRequest(`"${folder}" must be a full path, such as ~/code/my-app`);
  return path.resolve(expanded);
}
