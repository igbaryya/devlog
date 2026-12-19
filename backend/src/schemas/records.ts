import { z } from 'zod';
import { dateSchema } from './journal';

/** What tasks and bugs are both made of: one-line titles, and a changelog with the commits each change is in. */

export const oneLine = z.string().trim().min(1).max(300).refine((text) => !text.includes('\n'), 'must be a single line');

export const descriptionSchema = z.string().trim().max(20_000);

export const searchWordsSchema = z.string().trim().max(200).optional().describe('Words in the title, description or ID');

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

export type CreateChangelogEntryInput = z.infer<typeof createChangelogEntrySchema>;
export type UpdateChangelogEntryInput = z.infer<typeof updateChangelogEntrySchema>;
