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

/** Most questions are a choice between two; more than four is a decision to break up. */
const MAX_OPTIONS = 4;
const choiceNumber = z.number().int().min(1).max(MAX_OPTIONS);

const questionFields = {
  question: oneLine.max(500).describe('What only the developer can decide, as one question that makes sense without reading the code'),
  options: z
    .array(oneLine)
    .max(MAX_OPTIONS)
    .refine((options) => options.length !== 1, 'give two to four options, or none')
    .describe('The answers you weighed, two to four, each a whole answer with what it means. None for an open question'),
  recommended: choiceNumber.nullable().describe('The option you would pick, counted from 1'),
};

const pointsAtAnOption = ({ options, recommended }: { options?: string[]; recommended?: number | null }) => !recommended || recommended <= (options?.length ?? MAX_OPTIONS);

export const askQuestionSchema = z
  .object({ ...questionFields, options: questionFields.options.default([]), recommended: questionFields.recommended.default(null) })
  .refine(pointsAtAnOption, { message: 'recommended has to be the number of one of the options', path: ['recommended'] });

export const answerSchema = z
  .object({
    choice: choiceNumber.nullable().default(null).describe('The option the developer chose, counted from 1. Null when they answered in their own words alone'),
    text: z.string().trim().max(5_000).default('').describe("The developer's words, as they said them"),
  })
  .refine(({ choice, text }) => choice !== null || text !== '', 'Choose an option or write the answer');

export const updateQuestionSchema = z
  .object({
    ...questionFields,
    answer: answerSchema.nullable().describe('The answer the developer gave, or null to take it back'),
  })
  .partial()
  .refine(pointsAtAnOption, { message: 'recommended has to be the number of one of the options', path: ['recommended'] });

export type CreateChangelogEntryInput = z.infer<typeof createChangelogEntrySchema>;
export type UpdateChangelogEntryInput = z.infer<typeof updateChangelogEntrySchema>;
export type AskQuestionInput = z.infer<typeof askQuestionSchema>;
export type AnswerInput = z.infer<typeof answerSchema>;
export type UpdateQuestionInput = z.infer<typeof updateQuestionSchema>;
