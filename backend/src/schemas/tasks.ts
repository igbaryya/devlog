import { z } from 'zod';
import { dateSchema } from './journal';
import { projectParamsSchema } from './projects';

/** In the order work moves through them, which is the order the board shows. */
export const TASK_STATUSES = ['backlog', 'todo', 'in-progress', 'in-review', 'done', 'blocked'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
/** The group of every task that wasn't put in one. */
export const DEFAULT_GROUP = 'Untitled';

export const taskIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}$/, 'expected a task ID such as DEV-001').describe('Task ID, e.g. DEV-001');
export const subtaskIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}_s\d+$/, 'expected a subtask ID such as DEV-001_s1').describe('Subtask ID, e.g. DEV-001_s1');
export const changelogEntryIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}_c\d+$/, 'expected a changelog entry ID such as DEV-001_c1').describe('Changelog entry ID, e.g. DEV-001_c1');

const oneLine = z.string().trim().min(1).max(300).refine((text) => !text.includes('\n'), 'must be a single line');
const groupName = oneLine.max(60);

const taskFields = {
  title: oneLine.describe('What has to happen, as a short action'),
  description: z.string().trim().max(20_000).describe('What and why, in Markdown'),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  group: groupName.describe(`The group the task is listed under, such as a feature or a release. Use a group other tasks are in when one fits, by the same name; a new name makes a new group. "${DEFAULT_GROUP}" is for tasks that belong to none`),
  due: dateSchema.nullable(),
};

const note = z.string().trim().min(1).max(500).optional().describe('Why this changed, kept in the task history. Required when setting status to done: say what confirmed the work is finished');
const revision = z.string().optional().describe('The revision of the task you read. Required when changing its title or description');

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskFields.description.default(''),
  status: taskFields.status.default('todo'),
  priority: taskFields.priority.default('medium'),
  group: taskFields.group.default(DEFAULT_GROUP),
  due: taskFields.due.default(null),
  subtasks: z.array(oneLine).max(50).default([]).describe('Titles of subtasks to create with it'),
  allowDuplicate: z.boolean().default(false).describe('Create it even though another task has the same title'),
});

export const updateTaskSchema = z.object({ ...taskFields }).partial().extend({
  beforeId: taskIdSchema.nullable().optional().describe('Place the task before this one, or last when null'),
  note,
  revision,
});

export const renameGroupSchema = z.object({ group: groupName, name: groupName });

export const listTasksSchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  search: z.string().trim().max(200).optional().describe('Words in the title, description or ID'),
});

export const createSubtaskSchema = z.object({ title: oneLine });
export const updateSubtaskSchema = z.object({ title: oneLine, done: z.boolean() }).partial();

const COMMIT = /^(?:(?:[\w.-]+\/)?[\w.-]+@)?[0-9a-f]{7,40}$/;
const GITHUB_LINK = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:commit|pull\/\d+\/(?:commits|changes))\/([0-9a-f]{7,40})\S*$/;

/** A link copied from GitHub is kept as owner/repo@hash, which the portal turns back into the link. */
const commit = z
  .string()
  .trim()
  .overwrite((text) => text.replace(GITHUB_LINK, '$1@$2'))
  .regex(COMMIT, 'expected a commit such as a1b2c3d, repo@a1b2c3d or owner/repo@a1b2c3d');

const changelogFields = {
  text: oneLine.describe('What is different now, in one line: the change itself, not the steps that led to it'),
  commits: z
    .array(commit)
    .max(20)
    .describe('The commits it is in, as git printed them: owner/repo@a1b2c3d when the repository is on GitHub, so the developer can open it, else repo@a1b2c3d. Never guess a hash; leave this empty when nothing was committed'),
  date: dateSchema.describe('The day of the change. Today when left out'),
};

export const createChangelogEntrySchema = z.object({ ...changelogFields, commits: changelogFields.commits.default([]), date: changelogFields.date.optional() });
export const updateChangelogEntrySchema = z.object(changelogFields).partial();

export const taskParamsSchema = projectParamsSchema.extend({ id: taskIdSchema });
export const subtaskParamsSchema = taskParamsSchema.extend({ subtaskId: subtaskIdSchema });
export const changelogParamsSchema = taskParamsSchema.extend({ entryId: changelogEntryIdSchema });

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type RenameGroupInput = z.infer<typeof renameGroupSchema>;
export type ListTasksInput = z.infer<typeof listTasksSchema>;
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>;
export type CreateChangelogEntryInput = z.infer<typeof createChangelogEntrySchema>;
export type UpdateChangelogEntryInput = z.infer<typeof updateChangelogEntrySchema>;
