import { BUG_SEVERITIES, BUG_STATUSES, type BugSeverity, type BugStatus } from '../schemas/bugs';
import type { Metadata } from '../storage/frontmatter';
import {
  countOf, descriptionOf, nextAfter, oneOf, parseBlocks, renderChangelog, renderFile, renderQuestions, renderRecord, takeChangelog, takeQuestions, type ChangelogEntry, type Question,
} from './recordsText';

/** bugs.md as text, in the format recordsText describes: the oldest bug first, each with its description, questions and changelog. Pure functions only. */

export interface Bug {
  id: string;
  title: string;
  description: string;
  status: BugStatus;
  severity: BugSeverity;
  /** The task it belongs to, when there is one. */
  task: string | null;
  /** The release its fix ships in, when there is one. */
  release: string | null;
  /** Lowercase words to filter by, in the order they were given. */
  tags: string[];
  created: string;
  updated: string | null;
  /** When it was fixed or set to stay as it is. Null while that still has to happen. */
  resolved: string | null;
  /** In the order they were asked. */
  questions: Question[];
  /** The number the next question gets; it only grows, so a deleted question's ID is never handed out again. */
  nextQuestion: number;
  /** Oldest first: the fix, with the commits it is in. */
  changelog: ChangelogEntry[];
  /** The number the next changelog entry gets; it only grows as well. */
  nextChange: number;
  /** Frontmatter fields DevLog doesn't know, kept as they are. */
  extra: Metadata;
}

export interface BugFile {
  /** The number the next bug gets; it only grows as well. */
  next: number;
  bugs: Bug[];
}

export const bugId = (slug: string, number: number) => `bug_${slug}-${number}`;

export function parseBugs(text: string, file: string): BugFile {
  const { header, blocks } = parseBlocks(text, file);
  const bugs = blocks.map(({ data, body }) => toBug(data, body, file));
  return { next: nextAfter(header.next, bugs.map((bug) => bug.id)), bugs };
}

function toBug(data: Metadata, body: string, file: string): Bug {
  const { id, title, status, severity, task, release, tags, created, updated, resolved, next_question, next_change, ...extra } = data;
  const bugId = String(id);
  const log = takeChangelog(body.split('\n'), bugId, next_change);
  const asked = takeQuestions(log.before, bugId, next_question);

  return {
    id: bugId,
    title: String(title ?? bugId),
    description: descriptionOf(asked.before),
    status: oneOf(BUG_STATUSES, status ?? 'open', `${bugId} has the status`, file),
    severity: oneOf(BUG_SEVERITIES, severity ?? 'medium', `${bugId} has the severity`, file),
    task: task ? String(task) : null,
    release: release ? String(release) : null,
    tags: tagsOf(tags),
    created: String(created ?? ''),
    updated: updated ? String(updated) : null,
    resolved: resolved ? String(resolved) : null,
    questions: asked.questions,
    nextQuestion: asked.nextQuestion,
    changelog: log.changelog,
    nextChange: log.nextChange,
    extra,
  };
}

/** Tags as typed into the file by hand: one, a list, or none; lowercase like those DevLog writes. */
const tagsOf = (tags: unknown): string[] => [...new Set((Array.isArray(tags) ? tags : [tags ?? '']).map((tag) => String(tag).trim().toLowerCase()).filter(Boolean))];

export function renderBugs(project: string, { next, bugs }: BugFile): string {
  return renderFile({ project, next }, '# Bugs', bugs.map(renderBug));
}

function renderBug(bug: Bug): string {
  const { id, title, status, severity, task, release, tags, created, updated, resolved, nextQuestion, nextChange, extra } = bug;
  const metadata = { id, title, status, severity, task, release, tags: tags.length ? tags : null, created, updated, resolved, next_question: countOf(nextQuestion), next_change: countOf(nextChange), ...extra };
  return renderRecord(metadata, bug, [renderQuestions(bug), renderChangelog(bug)]);
}
