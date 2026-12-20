import { z } from 'zod';
import { dateSchema } from './journal';
import { projectParamsSchema } from './projects';
import { descriptionSchema, oneLine } from './records';

/** In the order a release moves through them: planned, being built, then in production. */
export const RELEASE_STATUSES = ['planned', 'in-progress', 'live'] as const;

/** ms_ or rel_ and the project's slug, then the number: ms_devlog-1, rel_devlog-4. */
const SLUG = String.raw`[a-z0-9]+(?:-[a-z0-9]+)*`;

export const milestoneIdSchema = z
  .string()
  .regex(new RegExp(`^ms_${SLUG}-\\d+$`), 'expected a milestone ID such as ms_devlog-1')
  .describe('Milestone ID, e.g. ms_devlog-1');
export const releaseIdSchema = z
  .string()
  .regex(new RegExp(`^rel_${SLUG}-\\d+$`), 'expected a release ID such as rel_devlog-1')
  .describe('Release ID, e.g. rel_devlog-1');

/** As many journal days as a milestone can hold: one for every working day of a long one. */
export const MAX_DAYS = 200;

const milestoneFields = {
  title: oneLine.describe('Where the work is going, in a few words, such as "Self-serve checkout"'),
  goal: descriptionSchema.describe(
    'In Markdown: the end state once every release is live, what is true then for the people who use it. Not the steps to get there: those are the releases'
  ),
  journal: z
    .array(dateSchema)
    .max(MAX_DAYS)
    .describe('Journal days that belong to this milestone, such as the day something about it was decided. Each needs an entry. The list replaces the days there are'),
};

export const createMilestoneSchema = z.object({
  ...milestoneFields,
  goal: milestoneFields.goal.default(''),
  journal: milestoneFields.journal.default([]),
  allowDuplicate: z.boolean().default(false).describe('Create it even though another milestone has the same title'),
});

export const updateMilestoneSchema = z
  .object(milestoneFields)
  .partial()
  .extend({ revision: z.string().optional().describe('The revision of the milestone you read. Required when changing its title or goal') });

const releaseFields = {
  milestone: milestoneIdSchema.describe('The milestone it is a step toward'),
  title: oneLine.describe('What the release brings, in a few words, such as "Payments"'),
  version: oneLine.max(60).nullable().describe('What it is called in production: the version or tag it ships as, such as v2.4.0. Null while it has none'),
  status: z.enum(RELEASE_STATUSES).describe('planned: not started; in-progress: being built; live: in production'),
  start: dateSchema.nullable().describe('The first day of its window'),
  end: dateSchema.nullable().describe('The last day of its window: when it is meant to be live'),
  notes: descriptionSchema.describe('Release notes in Markdown: what is different for the people who use it, in their words. From the changelog of its tasks and bugs, not a list of commits'),
};

const note = z.string().trim().min(1).max(500).optional().describe("Why this changed, kept in the release's history. Required when setting status to live: say what confirmed it is in production");

export const createReleaseSchema = z.object({
  ...releaseFields,
  version: releaseFields.version.default(null),
  status: releaseFields.status.default('planned'),
  start: releaseFields.start.default(null),
  end: releaseFields.end.default(null),
  notes: releaseFields.notes.default(''),
});

export const updateReleaseSchema = z
  .object(releaseFields)
  .partial()
  .extend({ note, revision: z.string().optional().describe('The revision of the release you read. Required when changing its title or notes') });

export const milestoneParamsSchema = projectParamsSchema.extend({ id: milestoneIdSchema });
export const releaseParamsSchema = projectParamsSchema.extend({ id: releaseIdSchema });

export type ReleaseStatus = (typeof RELEASE_STATUSES)[number];
export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;
export type CreateReleaseInput = z.infer<typeof createReleaseSchema>;
export type UpdateReleaseInput = z.infer<typeof updateReleaseSchema>;
