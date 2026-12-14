import { z } from 'zod';
import { projectParamsSchema } from './projects';

export const dateSchema = z.iso.date().describe('Calendar day, YYYY-MM-DD');

export const journalParamsSchema = projectParamsSchema.extend({ date: dateSchema });

/** `baseContent` is the text the edit started from; it lets a save that raced another one be merged instead of refused. */
export const saveJournalSchema = z.object({
  content: z.string().max(200_000),
  baseContent: z.string().max(200_000).default(''),
});

const sectionText = (about: string) =>
  z
    .string()
    .trim()
    .min(1)
    .max(8000)
    .refine((text) => !/^#{1,2}\s/m.test(text), 'leave out the heading: DevLog adds it')
    .refine((text) => !/^\s*(```|~~~)/m.test(text), 'no code blocks: the journal tells the story, the repository has the code')
    .describe(about)
    .optional();

export const journalSectionShape = {
  overview: sectionText('How the day went, in two to four sentences someone who has never seen the code can follow.'),
  whatHappened: sectionText('The main things worked on and how far each one got. Short paragraphs or a short list.'),
  challenges: sectionText('What was hard, stuck or still unresolved. On a smooth day, say that in one sentence.'),
  decisions: sectionText('Choices made and why, and things learned. If there were none, say so in one sentence.'),
  nextSteps: sectionText('What comes next. Plans and unfinished work go here, never under What Happened.'),
};

export const agentJournalSchema = z.object({
  ...journalSectionShape,
  date: dateSchema.optional().describe('Defaults to today. Give it only to finish an earlier day, e.g. after midnight'),
  revision: z.string().optional().describe('The revision of the entry you read. Required once the entry exists'),
});

export type SaveJournalInput = z.infer<typeof saveJournalSchema>;
export type AgentJournalInput = z.infer<typeof agentJournalSchema>;
