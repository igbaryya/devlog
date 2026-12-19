import { z } from 'zod';
import { projectParamsSchema } from './projects';
import { askQuestionSchema, descriptionSchema, oneLine, searchWordsSchema } from './records';
import { taskIdSchema } from './tasks';

/** In the order a bug moves through them, which is the order the list shows. */
export const BUG_STATUSES = ['open', 'in-progress', 'fixed', 'verified', 'wont-fix'] as const;
/** From the least harm to the most. */
export const BUG_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;

/** bug_ and the project's slug, then the number: bug_devlog-12. */
const BUG_ID = String.raw`bug_[a-z0-9]+(?:-[a-z0-9]+)*-\d+`;

export const bugIdSchema = z.string().regex(new RegExp(`^${BUG_ID}$`), 'expected a bug ID such as bug_devlog-1').describe('Bug ID, e.g. bug_devlog-1');
export const bugChangelogEntryIdSchema = z
  .string()
  .regex(new RegExp(`^${BUG_ID}_c\\d+$`), 'expected a changelog entry ID such as bug_devlog-1_c1')
  .describe('Changelog entry ID, e.g. bug_devlog-1_c1');
export const bugQuestionIdSchema = z
  .string()
  .regex(new RegExp(`^${BUG_ID}_q\\d+$`), 'expected a question ID such as bug_devlog-1_q1')
  .describe('Question ID, e.g. bug_devlog-1_q1');

const bugFields = {
  title: oneLine.describe('What goes wrong, in one line, as someone using it would put it'),
  description: descriptionSchema.describe('In Markdown: how to make it happen, what should happen, what happens instead, and where (page, command, version, error message)'),
  status: z.enum(BUG_STATUSES).describe('open: reported; in-progress: being fixed; fixed: the fix is in, waiting for the developer to check it; verified: the fix is confirmed; wont-fix: it stays as it is'),
  severity: z.enum(BUG_SEVERITIES).describe('critical: data is lost, security, or nothing works; high: a main path is broken; medium: broken, with a way around it; low: cosmetic'),
  task: taskIdSchema.nullable().describe('The task this bug belongs to, when there is one'),
};

const note = z.string().trim().min(1).max(500).optional().describe("Why this changed, kept in the bug's history. Required when setting status to verified or wont-fix: say what confirmed the fix, or why it stays");
const revision = z.string().optional().describe('The revision of the bug you read. Required when changing its title or description');

export const createBugSchema = z.object({
  ...bugFields,
  description: bugFields.description.default(''),
  status: bugFields.status.default('open'),
  severity: bugFields.severity.default('medium'),
  task: bugFields.task.default(null),
  questions: z.array(askQuestionSchema).max(10).default([]).describe('What only the developer can decide about it, asked with it'),
  allowDuplicate: z.boolean().default(false).describe('Report it even though another bug has the same title'),
});

export const updateBugSchema = z.object(bugFields).partial().extend({ note, revision });

export const listBugsSchema = z.object({
  status: z.enum(BUG_STATUSES).optional(),
  severity: z.enum(BUG_SEVERITIES).optional(),
  search: searchWordsSchema,
});

export const bugParamsSchema = projectParamsSchema.extend({ id: bugIdSchema });
export const bugChangelogParamsSchema = bugParamsSchema.extend({ entryId: bugChangelogEntryIdSchema });
export const bugQuestionParamsSchema = bugParamsSchema.extend({ questionId: bugQuestionIdSchema });

export type BugStatus = (typeof BUG_STATUSES)[number];
export type BugSeverity = (typeof BUG_SEVERITIES)[number];
export type CreateBugInput = z.infer<typeof createBugSchema>;
export type UpdateBugInput = z.infer<typeof updateBugSchema>;
export type ListBugsInput = z.infer<typeof listBugsSchema>;
