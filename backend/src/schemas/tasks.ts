import { z } from 'zod';
import { dateSchema } from './journal';
import { releaseIdSchema } from './milestones';
import { projectParamsSchema } from './projects';
import { askQuestionSchema, descriptionSchema, oneLine, searchWordsSchema } from './records';

/** In the order work moves through them, which is the order the board shows. */
export const TASK_STATUSES = ['backlog', 'todo', 'in-progress', 'in-review', 'done', 'blocked'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
/** The group of every task that wasn't put in one. */
export const DEFAULT_GROUP = 'Untitled';

export const taskIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}$/, 'expected a task ID such as DEV-001').describe('Task ID, e.g. DEV-001');
export const subtaskIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}_s\d+$/, 'expected a subtask ID such as DEV-001_s1').describe('Subtask ID, e.g. DEV-001_s1');
export const changelogEntryIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}_c\d+$/, 'expected a changelog entry ID such as DEV-001_c1').describe('Changelog entry ID, e.g. DEV-001_c1');
export const questionIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}_q\d+$/, 'expected a question ID such as DEV-001_q1').describe('Question ID, e.g. DEV-001_q1');

const groupName = oneLine.max(60);

const taskFields = {
  title: oneLine.describe('What has to happen, as a short action'),
  description: descriptionSchema.describe('What and why, in Markdown'),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  group: groupName.describe(`The group the task is listed under, such as a feature or a release. Use a group other tasks are in when one fits, by the same name; a new name makes a new group. "${DEFAULT_GROUP}" is for tasks that belong to none`),
  due: dateSchema.nullable(),
  release: releaseIdSchema.nullable().describe("The release it ships in, from get_context's milestones. Null for none"),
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
  release: taskFields.release.default(null),
  subtasks: z.array(oneLine).max(50).default([]).describe('Titles of subtasks to create with it'),
  questions: z.array(askQuestionSchema).max(10).default([]).describe('What only the developer can decide before or during the work, asked with it'),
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
  search: searchWordsSchema,
});

export const createSubtaskSchema = z.object({ title: oneLine });
export const updateSubtaskSchema = z.object({ title: oneLine, done: z.boolean() }).partial();

export const taskParamsSchema = projectParamsSchema.extend({ id: taskIdSchema });
export const subtaskParamsSchema = taskParamsSchema.extend({ subtaskId: subtaskIdSchema });
export const changelogParamsSchema = taskParamsSchema.extend({ entryId: changelogEntryIdSchema });
export const questionParamsSchema = taskParamsSchema.extend({ questionId: questionIdSchema });

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type RenameGroupInput = z.infer<typeof renameGroupSchema>;
export type ListTasksInput = z.infer<typeof listTasksSchema>;
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>;
