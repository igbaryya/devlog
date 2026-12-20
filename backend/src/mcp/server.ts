import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z, ZodError } from 'zod';
import { bugChangelogEntryIdSchema, bugIdSchema, bugQuestionIdSchema, createBugSchema, listBugsSchema, updateBugSchema } from '../schemas/bugs';
import { agentJournalSchema, dateSchema } from '../schemas/journal';
import { createMilestoneSchema, createReleaseSchema, milestoneIdSchema, releaseIdSchema, updateMilestoneSchema, updateReleaseSchema } from '../schemas/milestones';
import { agentNamesSchema, slugSchema } from '../schemas/projects';
import { askQuestionSchema, createChangelogEntrySchema, updateChangelogEntrySchema, updateQuestionSchema } from '../schemas/records';
import { searchSchema } from '../schemas/search';
import {
  changelogEntryIdSchema,
  createSubtaskSchema,
  createTaskSchema,
  listTasksSchema,
  questionIdSchema,
  subtaskIdSchema,
  taskIdSchema,
  updateSubtaskSchema,
  updateTaskSchema,
} from '../schemas/tasks';
import {
  askBugQuestion,
  createBug,
  createBugChangelogEntry,
  deleteBug,
  deleteBugChangelogEntry,
  deleteBugQuestion,
  getBug,
  listBugs,
  toBugSummary,
  updateBug,
  updateBugChangelogEntry,
  updateBugQuestion,
  type BugView,
} from '../services/bugs';
import { getContext } from '../services/context';
import { getEntryForAgent, writeEntryAsAgent } from '../services/journal';
import { createMilestone, createRelease, listMilestones, toMilestoneSummary, updateMilestone, updateRelease } from '../services/milestones';
import { listProjects, matchProject } from '../services/projects';
import { deleteMilestone, deleteRelease, getMilestoneWithWork } from '../services/releaseWork';
import { search, type SearchResult, type SearchResults } from '../services/search';
import {
  askQuestion,
  createChangelogEntry,
  createSubtask,
  createTask,
  deleteChangelogEntry,
  deleteQuestion,
  deleteSubtask,
  deleteTask,
  getTask,
  listTasks,
  toSummary,
  updateChangelogEntry,
  updateQuestion,
  updateSubtask,
  updateTask,
  type TaskView,
} from '../services/tasks';
import { learnWords } from '../services/words';
import type { Store } from '../storage/store';
import { agentActor } from '../utils/actor';
import { localDate } from '../utils/dates';
import { AppError, badRequest, describeIssues } from '../utils/errors';
import { INSTRUCTIONS } from './instructions';

/**
 * MCP tools over the same services the portal uses, so a task created here shows up there immediately and vice versa.
 * Input schemas are the REST schemas; results carry both a JSON text block and `structuredContent`; failures come
 * back as `isError` with the reason.
 */

export const MCP_SERVER_NAME = 'devlog';

type ToolResult = { content: { type: 'text'; text: string }[]; structuredContent?: Record<string, unknown>; isError?: boolean };

const project = slugSchema.describe('Project slug, from list_projects');
const taskShape = { project, id: taskIdSchema };
const subtaskShape = { project, taskId: taskIdSchema, id: subtaskIdSchema };
const bugShape = { project, id: bugIdSchema };
const milestoneShape = { project, id: milestoneIdSchema };
const releaseShape = { project, id: releaseIdSchema };
/** A changelog belongs to a task, or to a bug: one of the two IDs. */
const changelogOwner = { taskId: taskIdSchema.optional().describe('The task it was changed for'), bugId: bugIdSchema.optional().describe('Or the bug it fixed') };
const changelogShape = { project, ...changelogOwner, id: z.string().describe('Changelog entry ID, e.g. DEV-001_c1 or bug_devlog-1_c1') };
/** A question is asked on a task, or on a bug: one of the two IDs. */
const questionOwner = { taskId: taskIdSchema.optional().describe('The task the question holds up'), bugId: bugIdSchema.optional().describe('Or the bug') };
const questionShape = { project, ...questionOwner, id: z.string().describe('Question ID, e.g. DEV-001_q1 or bug_devlog-1_q1') };

function ok(data: Record<string, unknown>): ToolResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], structuredContent: data };
}

function fail(err: unknown): ToolResult {
  const message =
    err instanceof ZodError ? `Invalid input: ${describeIssues(err)}` : err instanceof AppError ? err.message : `Unexpected error: ${(err as Error).message}`;
  return { content: [{ type: 'text', text: message }], isError: true };
}

/** Wraps a handler so every tool returns the same success/error shape. */
const tool = <A>(handler: (args: A) => Promise<Record<string, unknown>>) => async (args: A): Promise<ToolResult> => {
  try {
    return ok(await handler(args));
  } catch (err) {
    return fail(err);
  }
};

type InProject = { project: string };

/** One server per MCP session; `agent` is the name the session's client reported in initialize. */
export function buildMcpServer(store: Store, agent: string | null): McpServer {
  const server = new McpServer({ name: MCP_SERVER_NAME, version: '1.0.0' }, { instructions: INSTRUCTIONS });
  registerReadTools(server, store);
  registerJournalTools(server, store, agent);
  registerTaskTools(server, store, agent);
  registerSubtaskTools(server, store, agent);
  registerBugTools(server, store, agent);
  registerMilestoneTools(server, store, agent);
  registerChangelogTools(server, store, agent);
  registerQuestionTools(server, store, agent);
  return server;
}

function registerReadTools(server: McpServer, store: Store) {
  server.registerTool(
    'list_projects',
    {
      description: 'List the projects DevLog keeps. With cwd, `match` is the project developed in that folder, or null when the folder is not journaled.',
      inputSchema: { cwd: z.string().optional().describe('Absolute path of the folder you are working in') },
    },
    tool(async ({ cwd }: { cwd?: string }) => {
      const projects = await listProjects(store);
      return { match: cwd ? matchProject(projects, cwd)?.slug ?? null : null, projects };
    })
  );

  server.registerTool(
    'get_context',
    {
      description:
        "Read this before writing: today's journal entry (null when there is none yet), the entry before it, open tasks, tasks finished in the last week, and open bugs (fixed ones wait for the developer's check), each with its questions: act on the answers, and don't ask again what still waits. `milestones` are where the work is going: each goal not reached yet, with its releases, which tasks and bugs ship in. `summariesWanted` lists the days the developer flagged as too long: read each with get_journal and send its summary with write_journal. `checkIn` is the developer's own plan for today and, by the evening, how they felt it went (satisfaction 1 to 5): let it tell you what the day was for, but it is theirs, so don't copy it into the journal or count a plan as done.",
      inputSchema: { project },
    },
    tool(async ({ project: slug }: InProject) => ({ ...(await getContext(store, slug)) }))
  );

  server.registerTool(
    'search',
    {
      description:
        "Search the project's journal, tasks and bugs: when something was done, decided or went wrong, and whether a task or bug already covers it. Finds other word forms, typos and other names for the same thing. Best matches first, with the passages that matched; read the whole day with get_journal, the task with get_task or the bug with get_bug. `missing` lists the words a result doesn't have.",
      inputSchema: { project, ...searchSchema.shape },
    },
    tool(async ({ project: slug, ...input }: InProject & Record<string, unknown>) => toReadable(await search(store, slug, searchSchema.parse(input))))
  );
}

/** Agents read passages as text; the pieces are for marking them on screen. */
const toReadable = ({ results, ...about }: SearchResults) => ({ ...about, results: results.map(withPlainPassages) });

const withPlainPassages = ({ passages, ...result }: SearchResult) => ({
  ...result,
  passages: passages.map(({ section, pieces }) => ({ section, text: pieces.map((piece) => piece.text).join('') })),
});

function registerJournalTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'get_journal',
    {
      description: "Read one day's journal entry. `revision` is what write_journal needs to change it; `developerWrote` lists the passages that have to stay word for word; `summaryWanted` means the developer asks for a summary of this day.",
      inputSchema: { project, date: dateSchema.optional() },
    },
    tool(async ({ project: slug, date = localDate() }: InProject & { date?: string }) => ({ date, entry: await getEntryForAgent(store, slug, date) }))
  );

  server.registerTool(
    'write_journal',
    {
      description:
        "Write the day's journal entry. A new entry needs all five sections and a quote. To update one, send its revision and only the sections that change, each as its complete new text: rework it so it covers the whole day, keep what still holds, and don't repeat yourself. To sum up a flagged day, send its revision and the summary alone. First person, plain English, readable by someone who doesn't know the code. Where plain words stand in for a name the developer uses, list the pair in names.",
      inputSchema: { project, ...agentJournalSchema.shape, names: agentNamesSchema },
    },
    tool(async ({ project: slug, names, ...input }: InProject & Record<string, unknown>) => {
      const pairs = agentNamesSchema.parse(names);
      const written = await writeEntryAsAgent(store, slug, agentJournalSchema.parse(input), agentActor(agent));
      return { ...written, ...(await learnWords(store, slug, pairs, written.entry.content)) };
    })
  );
}

function registerTaskTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'list_tasks',
    { description: 'List tasks in board order, optionally by status, priority or exact words. To find one by what it is about, use search.', inputSchema: { project, ...listTasksSchema.shape } },
    tool(async ({ project: slug, ...filter }: InProject & Record<string, unknown>) => ({ tasks: (await listTasks(store, slug, listTasksSchema.parse(filter))).map(toSummary) }))
  );

  server.registerTool(
    'get_task',
    { description: 'One task with its description, questions, subtasks, changelog, revision and history.', inputSchema: taskShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => ({ task: await getTask(store, slug, id) }))
  );

  server.registerTool(
    'create_task',
    {
      description: 'Create a task for real work that still has to happen. DevLog assigns the ID. Use search first, in case a task already covers it. Refused when a task with the same title exists, unless allowDuplicate is set.',
      inputSchema: { project, ...createTaskSchema.shape },
    },
    tool(async ({ project: slug, ...input }: InProject & Record<string, unknown>) => ({
      task: await createTask(store, slug, createTaskSchema.parse(input), agentActor(agent)),
    }))
  );

  server.registerTool(
    'update_task',
    {
      description:
        'Change fields of a task. Status follows confirmed progress: in-progress when work started, in-review when it waits for a check, blocked when it is stuck, done only when it is confirmed finished (note says what confirmed it). Changing the title or description needs the revision you read; keep what the developer wrote there.',
      inputSchema: { ...taskShape, ...updateTaskSchema.shape },
    },
    tool(async ({ project: slug, id, ...patch }: InProject & { id: string } & Record<string, unknown>) => ({
      task: await updateTask(store, slug, id, updateTaskSchema.parse(patch), agentActor(agent)),
    }))
  );

  server.registerTool(
    'delete_task',
    { description: 'Delete a task created by mistake or as a duplicate. Finished work is set to done instead. The ID is never used again.', inputSchema: taskShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => deleteTask(store, slug, id, agentActor(agent)))
  );
}

function registerSubtaskTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'create_subtask',
    { description: 'Add a subtask to a task. Answers with the whole task.', inputSchema: { project, taskId: taskIdSchema, ...createSubtaskSchema.shape } },
    tool(async ({ project: slug, taskId, title }: InProject & { taskId: string; title: string }) => ({
      task: await createSubtask(store, slug, taskId, createSubtaskSchema.parse({ title }).title, agentActor(agent)),
    }))
  );

  server.registerTool(
    'update_subtask',
    { description: 'Rename a subtask, or set done once it is confirmed finished.', inputSchema: { ...subtaskShape, ...updateSubtaskSchema.shape } },
    tool(async ({ project: slug, taskId, id, ...patch }: InProject & { taskId: string; id: string } & Record<string, unknown>) => ({
      task: await updateSubtask(store, slug, taskId, id, updateSubtaskSchema.parse(patch), agentActor(agent)),
    }))
  );

  server.registerTool(
    'delete_subtask',
    { description: 'Delete a subtask. Its ID is never used again.', inputSchema: subtaskShape },
    tool(async ({ project: slug, taskId, id }: InProject & { taskId: string; id: string }) => ({
      task: await deleteSubtask(store, slug, taskId, id, agentActor(agent)),
    }))
  );
}

function registerBugTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'list_bugs',
    { description: 'List bugs, the oldest first, optionally by status, severity, tag or exact words. get_context has the open ones; to find one by what it is about, use search.', inputSchema: { project, ...listBugsSchema.shape } },
    tool(async ({ project: slug, ...filter }: InProject & Record<string, unknown>) => ({ bugs: (await listBugs(store, slug, listBugsSchema.parse(filter))).map(toBugSummary) }))
  );

  server.registerTool(
    'get_bug',
    { description: 'One bug with its description, questions, changelog, revision and history.', inputSchema: bugShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => ({ bug: await getBug(store, slug, id) }))
  );

  server.registerTool(
    'report_bug',
    {
      description:
        "Report a bug: something that doesn't work as it should, which you found and didn't fix. DevLog assigns the ID (bug_<project>-<number>). Check openBugs in get_context, or search, in case it is reported already. Write it so someone else can make it happen. Refused when a bug with the same title exists, unless allowDuplicate is set.",
      inputSchema: { project, ...createBugSchema.shape },
    },
    tool(async ({ project: slug, ...input }: InProject & Record<string, unknown>) => ({
      bug: await createBug(store, slug, createBugSchema.parse(input), agentActor(agent)),
    }))
  );

  server.registerTool(
    'update_bug',
    {
      description:
        "Change fields of a bug. Status follows what happened: in-progress when the fix started, fixed when it is committed (log it with create_changelog_entry and the bugId), verified only when the fix is confirmed to work, wont-fix when the developer decided it stays; note says why for those two. Changing the title or description needs the revision you read; keep what the developer wrote there.",
      inputSchema: { ...bugShape, ...updateBugSchema.shape },
    },
    tool(async ({ project: slug, id, ...patch }: InProject & { id: string } & Record<string, unknown>) => ({
      bug: await updateBug(store, slug, id, updateBugSchema.parse(patch), agentActor(agent)),
    }))
  );

  server.registerTool(
    'delete_bug',
    { description: 'Delete a bug reported by mistake or twice. A bug that was dealt with gets a status instead. The ID is never used again.', inputSchema: bugShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => deleteBug(store, slug, id, agentActor(agent)))
  );
}

function registerMilestoneTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'list_milestones',
    {
      description:
        'Every milestone with its goal and its releases: the window of each, the version it ships as in production, and whether it is live. get_context has the ones not reached yet. Release notes and what ships in each release are in get_milestone.',
      inputSchema: { project },
    },
    tool(async ({ project: slug }: InProject) => ({ milestones: (await listMilestones(store, slug)).map(toMilestoneSummary) }))
  );

  server.registerTool(
    'get_milestone',
    { description: 'One milestone with its goal, its releases with their notes and the tasks and bugs in each, the journal days attached to it, revisions and history.', inputSchema: milestoneShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => ({ milestone: await getMilestoneWithWork(store, slug, id) }))
  );

  server.registerTool(
    'create_milestone',
    {
      description:
        'Create a milestone the developer asked for: where the work is going. Its goal says what is true once it is reached; the steps there are its releases (create_release). DevLog assigns the ID (ms_<project>-<number>). Refused when one with the same title exists, unless allowDuplicate is set.',
      inputSchema: { project, ...createMilestoneSchema.shape },
    },
    tool(async ({ project: slug, ...input }: InProject & Record<string, unknown>) => ({
      milestone: await createMilestone(store, slug, createMilestoneSchema.parse(input), agentActor(agent)),
    }))
  );

  server.registerTool(
    'update_milestone',
    {
      description:
        "Change a milestone's title or goal, with the revision you read; keep what the developer wrote there. Or attach journal days to it: journal is the complete new list. A day belongs to it when its entry is about this milestone, such as a decision on it.",
      inputSchema: { ...milestoneShape, ...updateMilestoneSchema.shape },
    },
    tool(async ({ project: slug, id, ...patch }: InProject & { id: string } & Record<string, unknown>) => ({
      milestone: await updateMilestone(store, slug, id, updateMilestoneSchema.parse(patch), agentActor(agent)),
    }))
  );

  server.registerTool(
    'delete_milestone',
    { description: 'Delete a milestone created by mistake, with its releases. Their tasks and bugs stay, in no release. The IDs are never used again.', inputSchema: milestoneShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => deleteMilestone(store, slug, id, agentActor(agent)))
  );

  server.registerTool(
    'create_release',
    {
      description:
        'Add a release to a milestone: one step toward its goal, with its window and, once known, the version it ships as in production. DevLog assigns the ID (rel_<project>-<number>). Put tasks and bugs in it with release on update_task and update_bug.',
      inputSchema: { project, ...createReleaseSchema.shape },
    },
    tool(async ({ project: slug, ...input }: InProject & Record<string, unknown>) => ({
      release: await createRelease(store, slug, createReleaseSchema.parse(input), agentActor(agent)),
    }))
  );

  server.registerTool(
    'update_release',
    {
      description:
        "Change a release, or move it to another milestone. Status follows production: in-progress while it is built, live only once it is in production (note says what confirmed it). When it goes live, write its notes from what its tasks and bugs changed (get_milestone lists them), for the people who use it. Changing the title or notes needs the revision you read; keep what the developer wrote there.",
      inputSchema: { ...releaseShape, ...updateReleaseSchema.shape },
    },
    tool(async ({ project: slug, id, ...patch }: InProject & { id: string } & Record<string, unknown>) => ({
      release: await updateRelease(store, slug, id, updateReleaseSchema.parse(patch), agentActor(agent)),
    }))
  );

  server.registerTool(
    'delete_release',
    { description: 'Delete a release created by mistake. Its tasks and bugs stay, in no release. The ID is never used again.', inputSchema: releaseShape },
    tool(async ({ project: slug, id }: InProject & { id: string }) => deleteRelease(store, slug, id, agentActor(agent)))
  );
}

type Owner = { taskId?: string; bugId?: string };

/** Makes a change to what the task or the bug holds, and answers with the one that changed. `which` says what the ID is of. */
async function onOwner({ taskId, bugId }: Owner, which: string, ofTask: (taskId: string) => Promise<TaskView>, ofBug: (bugId: string) => Promise<BugView>) {
  if (!taskId === !bugId) throw badRequest(`Send taskId or bugId: ${which}`);
  return taskId ? { task: await ofTask(taskId) } : { bug: await ofBug(bugId!) };
}

const CHANGE_OWNER = 'the task the change was for, or the bug it fixed';

function registerChangelogTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'create_changelog_entry',
    {
      description:
        "Add a line to the changelog of a task, or of a bug it fixed: what is different now, with the commits it is in. One entry per change, not per commit: a change that took several commits, or several repositories, lists them all. Read the task or bug first if you may have logged it already. Answers with the whole task or bug.",
      inputSchema: { project, ...changelogOwner, ...createChangelogEntrySchema.shape },
    },
    tool(async ({ project: slug, taskId, bugId, ...input }: InProject & Owner & Record<string, unknown>) => {
      const entry = createChangelogEntrySchema.parse(input);
      return onOwner(
        { taskId, bugId },
        CHANGE_OWNER,
        (id) => createChangelogEntry(store, slug, id, entry, agentActor(agent)),
        (id) => createBugChangelogEntry(store, slug, id, entry, agentActor(agent))
      );
    })
  );

  server.registerTool(
    'update_changelog_entry',
    {
      description: 'Correct a changelog entry, or add the commits that came after it: commits is the complete new list. An entry the developer wrote stays as it is.',
      inputSchema: { ...changelogShape, ...updateChangelogEntrySchema.shape },
    },
    tool(async ({ project: slug, taskId, bugId, id, ...input }: InProject & Owner & { id: string } & Record<string, unknown>) => {
      const patch = updateChangelogEntrySchema.parse(input);
      return onOwner(
        { taskId, bugId },
        CHANGE_OWNER,
        (owner) => updateChangelogEntry(store, slug, owner, changelogEntryIdSchema.parse(id), patch, agentActor(agent)),
        (owner) => updateBugChangelogEntry(store, slug, owner, bugChangelogEntryIdSchema.parse(id), patch, agentActor(agent))
      );
    })
  );

  server.registerTool(
    'delete_changelog_entry',
    { description: 'Delete a changelog entry made by mistake. Its ID is never used again.', inputSchema: changelogShape },
    tool(async ({ project: slug, taskId, bugId, id }: InProject & Owner & { id: string }) =>
      onOwner(
        { taskId, bugId },
        CHANGE_OWNER,
        (owner) => deleteChangelogEntry(store, slug, owner, changelogEntryIdSchema.parse(id), agentActor(agent)),
        (owner) => deleteBugChangelogEntry(store, slug, owner, bugChangelogEntryIdSchema.parse(id), agentActor(agent))
      )
    )
  );
}

const QUESTION_OWNER = 'the task or the bug the question is about';

function registerQuestionTools(server: McpServer, store: Store, agent: string | null) {
  server.registerTool(
    'ask_question',
    {
      description:
        "Ask the developer something only they can decide, on the task or bug it is about, instead of writing it into the description. Give the options you weighed, each a whole answer, and the one you would pick; none for an open question. They answer in the portal, and the answer shows on the task or bug, also in get_context. Answers with the whole task or bug.",
      inputSchema: { project, ...questionOwner, ...askQuestionSchema.shape },
    },
    tool(async ({ project: slug, taskId, bugId, ...input }: InProject & Owner & Record<string, unknown>) => {
      const question = askQuestionSchema.parse(input);
      return onOwner(
        { taskId, bugId },
        QUESTION_OWNER,
        (id) => askQuestion(store, slug, id, question, agentActor(agent)),
        (id) => askBugQuestion(store, slug, id, question, agentActor(agent))
      );
    })
  );

  server.registerTool(
    'update_question',
    {
      description:
        'Reword a question nobody answered yet. Or, when the developer answered it to you in this session, pass the answer on in answer: the option they chose, and their words as they said them. An answer the developer gave in the portal stays as it is.',
      inputSchema: { ...questionShape, ...updateQuestionSchema.shape },
    },
    tool(async ({ project: slug, taskId, bugId, id, ...input }: InProject & Owner & { id: string } & Record<string, unknown>) => {
      const patch = updateQuestionSchema.parse(input);
      return onOwner(
        { taskId, bugId },
        QUESTION_OWNER,
        (owner) => updateQuestion(store, slug, owner, questionIdSchema.parse(id), patch, agentActor(agent)),
        (owner) => updateBugQuestion(store, slug, owner, bugQuestionIdSchema.parse(id), patch, agentActor(agent))
      );
    })
  );

  server.registerTool(
    'delete_question',
    { description: 'Withdraw a question nobody needs to answer any more. An answered one stays: it is a decision now.', inputSchema: questionShape },
    tool(async ({ project: slug, taskId, bugId, id }: InProject & Owner & { id: string }) =>
      onOwner(
        { taskId, bugId },
        QUESTION_OWNER,
        (owner) => deleteQuestion(store, slug, owner, questionIdSchema.parse(id), agentActor(agent)),
        (owner) => deleteBugQuestion(store, slug, owner, bugQuestionIdSchema.parse(id), agentActor(agent))
      )
    )
  );
}
