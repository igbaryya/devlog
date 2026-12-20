import type { Bug, BugSeverity, BugStatus } from '@/lib/api';
import { wordMatcher } from '@/lib/tasks';

/** In the order a bug moves through them, which is the order of the list. */
export const BUG_STATUSES: { value: BugStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in-progress', label: 'In Progress' },
  { value: 'fixed', label: 'Fixed' },
  { value: 'verified', label: 'Verified' },
  { value: 'wont-fix', label: 'Won’t Fix' },
];

/** The worst first. */
export const SEVERITIES: { value: BugSeverity; label: string }[] = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

export const bugStatusLabel = (status: BugStatus) => BUG_STATUSES.find((s) => s.value === status)!.label;
export const severityLabel = (severity: BugSeverity) => SEVERITIES.find((s) => s.value === severity)!.label;

/** Done with: the fix is confirmed, or it stays as it is. */
export const isClosed = (status: BugStatus) => status === 'verified' || status === 'wont-fix';

/** Still broken: reported, or being fixed. */
export const isBroken = (bug: Bug) => bug.status === 'open' || bug.status === 'in-progress';

/** As the backend takes them: up to 10 a bug, each up to 30 letters. */
export const MAX_TAGS = 10;
export const TAG_MAX_LENGTH = 30;

/** The tags the bugs have, A to Z. */
export const tagsIn = (bugs: Bug[]) => [...new Set(bugs.flatMap((bug) => bug.tags))].sort();

/** Adds what was typed, a tag for each part between commas, as the backend keeps them: in lowercase, and each once. */
export const addTags = (tags: string[], typed: string) => [...new Set([...tags, ...typed.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean)])];

export type BugFilter = { search: string; severity: BugSeverity | null; tag: string | null };

export const NO_BUG_FILTER: BugFilter = { search: '', severity: null, tag: null };

export function filterBugs(bugs: Bug[], { search, severity, tag }: BugFilter): Bug[] {
  const matches = wordMatcher(search);
  return bugs.filter((bug) => {
    if (severity && bug.severity !== severity) return false;
    if (tag && !bug.tags.includes(tag)) return false;
    return matches([bug.id, bug.title, bug.description, bug.task ?? '', ...bug.tags, ...bug.changelog.flatMap((c) => [c.text, ...c.commits])]);
  });
}

const rank = (severity: BugSeverity) => SEVERITIES.findIndex((s) => s.value === severity);
const numberOf = (id: string) => Number(id.match(/(\d+)$/)?.[1] ?? 0);

/** The worst first; of two as bad, the one reported last. */
const worstFirst = (a: Bug, b: Bug) => rank(a.severity) - rank(b.severity) || numberOf(b.id) - numberOf(a.id);

export type BugGroup = { status: BugStatus; label: string; bugs: Bug[] };

/** Bugs under their status, in the order of the statuses. A status without bugs is left out. */
export function groupBugs(bugs: Bug[]): BugGroup[] {
  return BUG_STATUSES.map(({ value, label }) => ({ status: value, label, bugs: bugs.filter((bug) => bug.status === value).sort(worstFirst) })).filter((group) => group.bugs.length);
}
