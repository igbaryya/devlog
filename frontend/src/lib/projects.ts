/** "My App 2" → "my-app-2". Empty for a name without Latin letters or digits, so the form asks for one. */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

export const taskPrefix = (slug: string) => slug.slice(0, 3).toUpperCase();

/** The folders typed one per line. */
export const toPaths = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

const LAST_PROJECT = 'devlog-project';

export function rememberProject(slug: string) {
  try { localStorage.setItem(LAST_PROJECT, slug); } catch { /* storage blocked: the first project opens instead */ }
}

export function lastProject(): string | null {
  try { return localStorage.getItem(LAST_PROJECT); } catch { return null; }
}
