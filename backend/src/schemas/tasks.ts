import { z } from 'zod';
import { dateSchema } from './journal';
import { projectParamsSchema } from './projects';

/** In the order work moves through them, which is the order the board shows. */
export const TASK_STATUSES = ['backlog', 'todo', 'in-progress', 'in-review', 'done', 'blocked'] as const;
export const TASK_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

export const taskIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}$/, 'expected a task ID such as DEV-001').describe('Task ID, e.g. DEV-001');
export const subtaskIdSchema = z.string().regex(/^[A-Z0-9-]{2,3}-\d{3,}_s\d+$/, 'expected a subtask ID such as DEV-001_s1').describe('Subtask ID, e.g. DEV-001_s1');

const oneLine = z.string().trim().min(1).max(300).refine((text) => !text.includes('\n'), 'must be a single line');

const taskFields = {
  title: oneLine.describe('What has to happen, as a short action'),
  description: z.string().trim().max(20_000).describe('What and why, in Markdown'),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  due: dateSchema.nullable(),
};

const note = z.string().trim().min(1).max(500).optional().describe('Why this changed, kept in the task history. Required when setting status to done: say what confirmed the work is finished');
const revision = z.string().optional().describe('The revision of the task you read. Required when changing its title or description');

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskFields.description.default(''),
  status: taskFields.status.default('todo'),
  priority: taskFields.priority.default('medium'),
  due: taskFields.due.default(null),
  subtasks: z.array(oneLine).max(50).default([]).describe('Titles of subtasks to create with it'),
  allowDuplicate: z.boolean().default(false).describe('Create it even though another task has the same title'),
});

export const updateTaskSchema = z.object({ ...taskFields }).partial().extend({
  beforeId: taskIdSchema.nullable().optional().describe('Place the task before this one, or last when null'),
  note,
  revision,
});

export const listTasksSchema = z.object({
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  search: z.string().trim().max(200).optional().describe('Words in the title, description or ID'),
});

export const createSubtaskSchema = z.object({ title: oneLine });
export const updateSubtaskSchema = z.object({ title: oneLine, done: z.boolean() }).partial();

export const taskParamsSchema = projectParamsSchema.extend({ id: taskIdSchema });
export const subtaskParamsSchema = taskParamsSchema.extend({ subtaskId: subtaskIdSchema });

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksInput = z.infer<typeof listTasksSchema>;
export type UpdateSubtaskInput = z.infer<typeof updateSubtaskSchema>;
