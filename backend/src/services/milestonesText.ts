import { RELEASE_STATUSES, type ReleaseStatus } from '../schemas/milestones';
import type { Metadata } from '../storage/frontmatter';
import { descriptionOf, nextAfter, oneOf, parseBlocks, renderFile, renderRecord } from './recordsText';

/**
 * milestones.md as text, in the format recordsText describes. Milestones and their releases are records in the one file, so a
 * change to both is one write: each milestone with its goal, then its releases with their notes, in the order they are planned.
 * Pure functions only.
 */

export interface Milestone {
  id: string;
  title: string;
  /** Markdown: the end state, once every release is live. */
  goal: string;
  /** Journal days that belong to it, oldest first. */
  journal: string[];
  created: string;
  updated: string | null;
  /** Frontmatter fields DevLog doesn't know, kept as they are. */
  extra: Metadata;
}

export interface Release {
  id: string;
  /** The milestone it is a step toward. */
  milestone: string;
  title: string;
  /** What it is called in production, such as v2.4.0. */
  version: string | null;
  status: ReleaseStatus;
  /** Its window, as calendar days. */
  start: string | null;
  end: string | null;
  /** When it went live. Null while it isn't. */
  live: string | null;
  /** Markdown: what is different for the people who use it. */
  notes: string;
  created: string;
  updated: string | null;
  extra: Metadata;
}

export interface MilestoneFile {
  /** The numbers the next milestone and the next release get; they only grow, so a deleted one's ID is never handed out again. */
  next: number;
  nextRelease: number;
  milestones: Milestone[];
  releases: Release[];
}

export const milestoneId = (slug: string, number: number) => `ms_${slug}-${number}`;
export const releaseId = (slug: string, number: number) => `rel_${slug}-${number}`;

const GOAL = 'Goal';
const NOTES = 'Release Notes';

const isReleaseBlock = (data: Metadata) => String(data.id).startsWith('rel_');

export function parseMilestones(text: string, file: string): MilestoneFile {
  const { header, blocks } = parseBlocks(text, file);
  const milestones = blocks.filter(({ data }) => !isReleaseBlock(data)).map(({ data, body }) => toMilestone(data, body));
  const releases = blocks.filter(({ data }) => isReleaseBlock(data)).map(({ data, body }) => toRelease(data, body, file));
  return {
    next: nextAfter(header.next, milestones.map((milestone) => milestone.id)),
    nextRelease: nextAfter(header.next_release, releases.map((release) => release.id)),
    milestones,
    releases,
  };
}

function toMilestone(data: Metadata, body: string): Milestone {
  const { id, title, journal, created, updated, ...extra } = data;
  const milestoneId = String(id);
  return {
    id: milestoneId,
    title: String(title ?? milestoneId),
    goal: descriptionOf(body.split('\n'), GOAL),
    journal: daysOf(journal),
    created: String(created ?? ''),
    updated: updated ? String(updated) : null,
    extra,
  };
}

/** Days as typed into the file by hand: one, a list, or none; each once and oldest first. */
const daysOf = (days: unknown): string[] => [...new Set((Array.isArray(days) ? days : [days ?? '']).map((day) => String(day).trim()).filter(Boolean))].sort();

function toRelease(data: Metadata, body: string, file: string): Release {
  const { id, milestone, title, version, status, start, end, live, created, updated, ...extra } = data;
  const releaseId = String(id);
  return {
    id: releaseId,
    milestone: String(milestone ?? ''),
    title: String(title ?? releaseId),
    version: version === undefined || version === null || version === '' ? null : String(version),
    status: oneOf(RELEASE_STATUSES, status ?? 'planned', `${releaseId} has the status`, file),
    start: start ? String(start) : null,
    end: end ? String(end) : null,
    live: live ? String(live) : null,
    notes: descriptionOf(body.split('\n'), NOTES),
    created: String(created ?? ''),
    updated: updated ? String(updated) : null,
    extra,
  };
}

const numberOf = (id: string) => Number(id.match(/(\d+)$/)?.[1] ?? 0);

/** The order they are planned in: by the day each starts, then the day it ends, and a release without either after those with them. */
export function inPlannedOrder(releases: Release[]): Release[] {
  const day = (value: string | null) => value ?? '9999-12-31';
  return [...releases].sort((a, b) => day(a.start).localeCompare(day(b.start)) || day(a.end).localeCompare(day(b.end)) || numberOf(a.id) - numberOf(b.id));
}

export function renderMilestones(project: string, { next, nextRelease, milestones, releases }: MilestoneFile): string {
  const known = new Set(milestones.map((milestone) => milestone.id));
  // A release whose milestone was taken out of the file by hand stays, at the end.
  const astray = releases.filter((release) => !known.has(release.milestone));
  const records = [
    ...milestones.flatMap((milestone) => [renderMilestone(milestone), ...inPlannedOrder(releases.filter((release) => release.milestone === milestone.id)).map(renderRelease)]),
    ...astray.map(renderRelease),
  ];
  return renderFile({ project, next, next_release: nextRelease }, '# Milestones', records);
}

function renderMilestone(milestone: Milestone): string {
  const { id, title, goal, journal, created, updated, extra } = milestone;
  return renderRecord({ id, title, journal: journal.length ? journal : null, created, updated, ...extra }, { title, description: goal }, [], GOAL);
}

function renderRelease(release: Release): string {
  const { id, milestone, title, version, status, start, end, live, notes, created, updated, extra } = release;
  return renderRecord({ id, milestone, title, version, status, start, end, live, created, updated, ...extra }, { title, description: notes }, [], NOTES);
}
