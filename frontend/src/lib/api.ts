const BASE_URL = '/api';

export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'in-review' | 'done' | 'blocked';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type BugStatus = 'open' | 'in-progress' | 'fixed' | 'verified' | 'wont-fix';
export type BugSeverity = 'low' | 'medium' | 'high' | 'critical';
export type ReleaseStatus = 'planned' | 'in-progress' | 'live';

export type Project = {
  slug: string;
  name: string;
  description: string;
  created: string;
  /** Folders whose agents keep this project up to date. */
  paths: string[];
  /** Names that mean the same here, such as [Jenkins, build server]. Search finds each by the others. */
  words: string[][];
  taskPrefix: string;
};

export type ProjectInput = Pick<Project, 'name' | 'slug' | 'description' | 'paths'>;

export type JournalEntry = {
  project: string;
  /** YYYY-MM-DD */
  date: string;
  /** A short line for the day, written by the agent. Null for a day that has none. */
  quote: string | null;
  /** The whole day in short, from an agent. Null for a day that has none. */
  summary: string | null;
  /** The day is flagged, and there is no summary yet of the text as it is now. */
  summaryWanted: boolean;
  /** Markdown, without the date title. */
  content: string;
  updated: string | null;
  /** 'you', or the name of the agent that wrote last. */
  updatedBy: string | null;
  revision: string;
};

export type JournalSummary = Omit<JournalEntry, 'content' | 'revision'> & { excerpt: string };

export type Subtask = { id: string; title: string; done: boolean };

/** Something that was changed for a task or a bug, and the commits it is in. */
export type ChangelogEntry = {
  id: string;
  /** YYYY-MM-DD, or null for one typed into the file by hand. */
  date: string | null;
  /** 'you', or the name of the agent that wrote it. */
  by: string;
  text: string;
  /** Each as a1b2c3d, repo@a1b2c3d or owner/repo@a1b2c3d. */
  commits: string[];
};

/** Something only the developer can decide, asked by an agent with the options it weighed. */
export type Question = {
  /** The task's or bug's ID, then _q and a number: DEV-001_q1. */
  id: string;
  /** YYYY-MM-DD, or null for one typed into the file by hand. */
  date: string | null;
  /** The name of the agent that asked, or 'you' for one typed by hand. */
  by: string;
  text: string;
  /** Each a whole answer. None for an open question. */
  options: string[];
  /** The option the asker would pick, counted from 1. */
  recommended: number | null;
  answer: Answer | null;
};

export type Answer = AnswerInput & {
  date: string | null;
  /** 'you', or the agent that passed on what the developer told it. */
  by: string;
};

/** The option chosen, counted from 1, and the developer's words; one of the two at least. */
export type AnswerInput = { choice: number | null; text: string };

export type Task = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  /** Tasks with the same one are listed together. */
  group: string;
  created: string;
  updated: string | null;
  due: string | null;
  completed: string | null;
  /** The release it ships in, when there is one. */
  release: string | null;
  subtasks: Subtask[];
  /** In the order they were asked. */
  questions: Question[];
  /** Oldest first. */
  changelog: ChangelogEntry[];
  /** Identifies the title and description, so an edit of either can't overwrite a newer one. */
  revision: string;
};

export type TaskEvent = { at: string; taskId: string; actor: string; text: string };
export type TaskDetails = Task & { history: TaskEvent[] };

export type TaskInput = Pick<Task, 'title'> & Partial<Pick<Task, 'description' | 'status' | 'priority' | 'group' | 'due' | 'release'>>;
export type TaskPatch = Partial<Pick<Task, 'title' | 'description' | 'status' | 'priority' | 'group' | 'due' | 'release' | 'revision'>> & {
  /** Place it before this task, or last when null. */
  beforeId?: string | null;
};
export type SubtaskPatch = Partial<Pick<Subtask, 'title' | 'done'>>;
export type ChangelogInput = Pick<ChangelogEntry, 'text' | 'commits'>;

export type Bug = {
  /** bug_ and the project's slug, then the number: bug_devlog-12. */
  id: string;
  title: string;
  description: string;
  status: BugStatus;
  severity: BugSeverity;
  /** The task it belongs to, when there is one. */
  task: string | null;
  /** The release its fix ships in, when there is one. */
  release: string | null;
  /** Lowercase words to filter by. */
  tags: string[];
  created: string;
  updated: string | null;
  /** When it was fixed or set to stay as it is. Null while that still has to happen. */
  resolved: string | null;
  /** In the order they were asked. */
  questions: Question[];
  /** Oldest first: the fix, with the commits it is in. */
  changelog: ChangelogEntry[];
  revision: string;
};

export type BugEvent = { at: string; bugId: string; actor: string; text: string };
export type BugDetails = Bug & { history: BugEvent[] };
export type BugInput = Pick<Bug, 'title'> & Partial<Pick<Bug, 'description' | 'status' | 'severity' | 'task' | 'tags'>>;
export type BugPatch = Partial<Pick<Bug, 'title' | 'description' | 'status' | 'severity' | 'task' | 'release' | 'tags' | 'revision'>>;

/** One step toward a milestone's goal. */
export type Release = {
  /** rel_ and the project's slug, then the number: rel_devlog-4. */
  id: string;
  milestone: string;
  title: string;
  /** What it is called in production, such as v2.4.0. */
  version: string | null;
  status: ReleaseStatus;
  /** Its window, as YYYY-MM-DD. */
  start: string | null;
  end: string | null;
  /** When it went live. Null while it isn't. */
  live: string | null;
  /** Markdown: what is different for the people who use it. */
  notes: string;
  created: string;
  updated: string | null;
  /** Identifies the title and notes, so an edit of either can't overwrite a newer one. */
  revision: string;
};

/** Where the work is going: the goal, and the releases that get there in the order they are planned. */
export type Milestone = {
  /** ms_ and the project's slug, then the number: ms_devlog-1. */
  id: string;
  title: string;
  /** Markdown: the end state, once every release is live. */
  goal: string;
  /** Journal days that belong to it, oldest first. */
  journal: string[];
  created: string;
  updated: string | null;
  /** Identifies the title and goal. */
  revision: string;
  releases: Release[];
};

/** `id` is the milestone's, or that of one of its releases. */
export type MilestoneEvent = { at: string; id: string; actor: string; text: string };
export type MilestoneDetails = Milestone & { history: MilestoneEvent[] };
export type ReleaseDetails = Release & { history: MilestoneEvent[] };
export type MilestoneInput = Pick<Milestone, 'title'> & Partial<Pick<Milestone, 'goal'>>;
export type MilestonePatch = Partial<Pick<Milestone, 'title' | 'goal' | 'journal' | 'revision'>>;
export type ReleaseInput = Pick<Release, 'milestone' | 'title'> & Partial<Pick<Release, 'version' | 'status' | 'start' | 'end'>>;
export type ReleasePatch = Partial<Pick<Release, 'milestone' | 'title' | 'version' | 'status' | 'start' | 'end' | 'notes' | 'revision'>>;

/** What it was about: a task, a bug, a release with its milestone, a milestone, or a day of the journal. */
export type Activity = {
  at: string;
  actor: string;
  text: string;
  taskId: string | null;
  bugId: string | null;
  /** Null for a release that was deleted since. */
  milestoneId: string | null;
  releaseId: string | null;
  date: string | null;
};

/** A look back at earlier days, oldest first. The text is Markdown from the journal. */
export type Memory = { title: string; days: { date: string; text: string }[] };

/** The developer's own word on a day: their plan in the morning, then how it went. Markdown, or null where they said nothing. */
export type CheckIn = {
  project: string;
  date: string;
  plan: string | null;
  reflection: string | null;
  /** 1 (a rough day) to 5 (a great one). */
  satisfaction: number | null;
  updated: string | null;
};

/** What is left out stays as it is; an empty text takes it away. */
export type CheckInPatch = { plan?: string; reflection?: string; satisfaction?: number | null };

/** Something only the developer can do: answer what an agent asked, review a task, or check that a fix works. */
export type Need = {
  kind: 'question' | 'review' | 'fix';
  on: 'task' | 'bug';
  /** The task's or the bug's. */
  id: string;
  title: string;
  question: Pick<Question, 'id' | 'text'> | null;
};

export type Overview = {
  project: Project;
  latestEntry: JournalEntry | null;
  /** Only at certain times: the first day of a week, and in the evening. */
  memory: Memory | null;
  /** Today's. */
  checkIn: CheckIn | null;
  doneToday: Task[];
  /** The last two weeks, oldest first and ending today. */
  lastDays: { date: string; satisfaction: number | null }[];
  active: Task[];
  recentlyDone: Task[];
  counts: Record<TaskStatus, number>;
};

/** A day gone by, as the overview shows it when one is picked. */
export type Day = {
  date: string;
  checkIn: CheckIn | null;
  /** Finished that day, latest first. */
  done: Task[];
  entry: JournalEntry | null;
};

export type SearchKind = 'journal' | 'task' | 'bug';

/** A piece of a passage; `hit` is what the search found. */
export type TextPiece = { text: string; hit: boolean };

export type SearchResult = {
  kind: SearchKind;
  /** The date of a day, the ID of a task or a bug. */
  id: string;
  date: string;
  task: Pick<Task, 'title' | 'status' | 'priority'> | null;
  bug: Pick<Bug, 'title' | 'status' | 'severity'> | null;
  passages: { section: string | null; pieces: TextPiece[] }[];
  /** Passages that match as well but aren't included. */
  more: number;
  /** Searched words it doesn't have, when nothing has them all. */
  missing: string[];
};

/** `typed` is the part of the search that named it. */
export type SearchPeriod = { from: string; to: string; typed: string };

export type SearchResults = {
  results: SearchResult[];
  counts: Record<SearchKind, number>;
  period: SearchPeriod | null;
  corrected: { typed: string; used: string }[];
  related: { typed: string; found: string[] }[];
};

export type McpSession = {
  id: string;
  client: { name: string; version: string } | null;
  connectedAt: string;
  lastSeenAt: string;
  toolCalls: number;
  active: boolean;
};

export type Settings = {
  mcp: { name: string; url: string; claudeHooks: object; activeWindowMinutes: number; connected: number; sessions: McpSession[] };
  dataDir: string;
};

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  // No login (local-only tool). The backend still requires this header on writes so that another
  // site open in the browser cannot post to it — see backend/src/plugins/localGuard.ts.
  const headers: Record<string, string> = { 'x-devlog': '1' };
  if (options?.body) headers['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? 'DevLog’s backend isn’t answering. Is it running?');
  return data as T;
}

const tasksPath = (slug: string, id = '') => `/projects/${slug}/tasks${id && `/${id}`}`;
const subtasksPath = (slug: string, taskId: string, id = '') => `${tasksPath(slug, taskId)}/subtasks${id && `/${id}`}`;
const changelogPath = (slug: string, taskId: string, id = '') => `${tasksPath(slug, taskId)}/changelog${id && `/${id}`}`;
const bugsPath = (slug: string, id = '') => `/projects/${slug}/bugs${id && `/${id}`}`;
const bugChangelogPath = (slug: string, bugId: string, id = '') => `${bugsPath(slug, bugId)}/changelog${id && `/${id}`}`;
const milestonesPath = (slug: string, id = '') => `/projects/${slug}/milestones${id && `/${id}`}`;
const releasesPath = (slug: string, id = '') => `/projects/${slug}/releases${id && `/${id}`}`;
const questionPath = (slug: string, taskId: string, id: string) => `${tasksPath(slug, taskId)}/questions/${id}`;
const bugQuestionPath = (slug: string, bugId: string, id: string) => `${bugsPath(slug, bugId)}/questions/${id}`;

export const api = {
  projects: {
    list: () => request<Project[]>('/projects'),
    create: (body: ProjectInput) => request<Project>('/projects', json('POST', body)),
    update: (slug: string, body: Partial<Omit<ProjectInput, 'slug'>>) => request<Project>(`/projects/${slug}`, json('PATCH', body)),
    /** `baseWords` is what the edit started from, so names an agent added meanwhile stay. */
    saveWords: (slug: string, body: { words: string[][]; baseWords: string[][] }) => request<Project>(`/projects/${slug}/words`, json('PUT', body)),
    remove: (slug: string) => request<{ movedTo: string }>(`/projects/${slug}`, { method: 'DELETE' }),
    overview: (slug: string) => request<Overview>(`/projects/${slug}/overview`),
    activity: (slug: string) => request<Activity[]>(`/projects/${slug}/activity`),
    /** The questions that wait for an answer, then the tasks in review and the fixes to check. */
    needsYou: (slug: string) => request<Need[]>(`/projects/${slug}/needs-you`),
    /** The days with a journal entry or a check-in, newest first. */
    days: (slug: string) => request<string[]>(`/projects/${slug}/days`),
    day: (slug: string, date: string) => request<Day>(`/projects/${slug}/days/${date}`),
  },
  journal: {
    list: (slug: string) => request<JournalSummary[]>(`/projects/${slug}/journal`),
    get: (slug: string, date: string) => request<JournalEntry>(`/projects/${slug}/journal/${date}`),
    /** Asks agents for a summary of a day that grew too long, or takes that back together with the summary. */
    flag: (slug: string, date: string, summarize: boolean) => request<JournalEntry>(`/projects/${slug}/journal/${date}`, json('PATCH', { summarize })),
    // keepalive lets the last save finish when the tab is being closed.
    save: (slug: string, date: string, body: { content: string; baseContent: string }) =>
      request<JournalEntry>(`/projects/${slug}/journal/${date}`, { ...json('PUT', body), keepalive: JSON.stringify(body).length < 60_000 }),
  },
  checkIns: {
    save: (slug: string, date: string, body: CheckInPatch) => request<CheckIn>(`/projects/${slug}/check-ins/${date}`, json('PATCH', body)),
  },
  tasks: {
    list: (slug: string) => request<Task[]>(tasksPath(slug)),
    get: (slug: string, id: string) => request<TaskDetails>(tasksPath(slug, id)),
    // The developer typed this title on purpose, so a second task with the same one is theirs to make.
    create: (slug: string, body: TaskInput) => request<Task>(tasksPath(slug), json('POST', { ...body, allowDuplicate: true })),
    update: (slug: string, id: string, body: TaskPatch) => request<Task>(tasksPath(slug, id), json('PATCH', body)),
    remove: (slug: string, id: string) => request<{ deleted: string }>(tasksPath(slug, id), { method: 'DELETE' }),
    renameGroup: (slug: string, group: string, name: string) => request<{ group: string }>(`/projects/${slug}/task-groups`, json('PATCH', { group, name })),
  },
  subtasks: {
    create: (slug: string, taskId: string, title: string) => request<Task>(subtasksPath(slug, taskId), json('POST', { title })),
    update: (slug: string, taskId: string, id: string, body: SubtaskPatch) => request<Task>(subtasksPath(slug, taskId, id), json('PATCH', body)),
    remove: (slug: string, taskId: string, id: string) => request<Task>(subtasksPath(slug, taskId, id), { method: 'DELETE' }),
  },
  changelog: {
    create: (slug: string, taskId: string, body: ChangelogInput) => request<Task>(changelogPath(slug, taskId), json('POST', body)),
    update: (slug: string, taskId: string, id: string, body: ChangelogInput) => request<Task>(changelogPath(slug, taskId, id), json('PATCH', body)),
    remove: (slug: string, taskId: string, id: string) => request<Task>(changelogPath(slug, taskId, id), { method: 'DELETE' }),
  },
  /** Agents ask; the developer answers, or deletes a question. */
  questions: {
    answer: (slug: string, taskId: string, id: string, answer: AnswerInput | null) => request<Task>(questionPath(slug, taskId, id), json('PATCH', { answer })),
    remove: (slug: string, taskId: string, id: string) => request<Task>(questionPath(slug, taskId, id), { method: 'DELETE' }),
  },
  bugs: {
    list: (slug: string) => request<Bug[]>(bugsPath(slug)),
    get: (slug: string, id: string) => request<BugDetails>(bugsPath(slug, id)),
    // As with tasks: a title typed on purpose is the developer's to repeat.
    create: (slug: string, body: BugInput) => request<Bug>(bugsPath(slug), json('POST', { ...body, allowDuplicate: true })),
    update: (slug: string, id: string, body: BugPatch) => request<Bug>(bugsPath(slug, id), json('PATCH', body)),
    remove: (slug: string, id: string) => request<{ deleted: string }>(bugsPath(slug, id), { method: 'DELETE' }),
  },
  bugChangelog: {
    create: (slug: string, bugId: string, body: ChangelogInput) => request<Bug>(bugChangelogPath(slug, bugId), json('POST', body)),
    update: (slug: string, bugId: string, id: string, body: ChangelogInput) => request<Bug>(bugChangelogPath(slug, bugId, id), json('PATCH', body)),
    remove: (slug: string, bugId: string, id: string) => request<Bug>(bugChangelogPath(slug, bugId, id), { method: 'DELETE' }),
  },
  bugQuestions: {
    answer: (slug: string, bugId: string, id: string, answer: AnswerInput | null) => request<Bug>(bugQuestionPath(slug, bugId, id), json('PATCH', { answer })),
    remove: (slug: string, bugId: string, id: string) => request<Bug>(bugQuestionPath(slug, bugId, id), { method: 'DELETE' }),
  },
  milestones: {
    list: (slug: string) => request<Milestone[]>(milestonesPath(slug)),
    get: (slug: string, id: string) => request<MilestoneDetails>(milestonesPath(slug, id)),
    // As with tasks: a title typed on purpose is the developer's to repeat.
    create: (slug: string, body: MilestoneInput) => request<Milestone>(milestonesPath(slug), json('POST', { ...body, allowDuplicate: true })),
    update: (slug: string, id: string, body: MilestonePatch) => request<Milestone>(milestonesPath(slug, id), json('PATCH', body)),
    /** Its releases go with it; their tasks and bugs stay, in no release. */
    remove: (slug: string, id: string) => request<{ deleted: string; releases: string[] }>(milestonesPath(slug, id), { method: 'DELETE' }),
  },
  releases: {
    get: (slug: string, id: string) => request<ReleaseDetails>(releasesPath(slug, id)),
    create: (slug: string, body: ReleaseInput) => request<Release>(releasesPath(slug), json('POST', body)),
    update: (slug: string, id: string, body: ReleasePatch) => request<Release>(releasesPath(slug, id), json('PATCH', body)),
    /** Its tasks and bugs stay, in no release. */
    remove: (slug: string, id: string) => request<{ deleted: string }>(releasesPath(slug, id), { method: 'DELETE' }),
  },
  search: (slug: string, q: string, kind?: SearchKind) => request<SearchResults>(`/projects/${slug}/search?${new URLSearchParams({ q, ...(kind && { kind }) })}`),
  settings: () => request<Settings>('/settings'),
  eventsUrl: `${BASE_URL}/events`,
};
