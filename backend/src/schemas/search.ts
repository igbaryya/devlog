import { z } from 'zod';

export const searchSchema = z.object({
  q: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe('What to look for, in your own words. A period such as "last week", "november" or "2026-12-03" narrows it down, and "quotes" find a phrase as it is written'),
  kind: z.enum(['journal', 'task']).optional().describe('Only the journal or only tasks'),
});

export type SearchInput = z.infer<typeof searchSchema>;
