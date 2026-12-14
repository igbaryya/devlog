import { z } from 'zod';

export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'use lowercase letters, numbers and single hyphens');

const projectFields = {
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(5000),
  paths: z.array(z.string().trim().min(1).max(1000)).max(50).describe('Folders this project is developed in, so agents working there know it is theirs'),
};

export const createProjectSchema = z.object({
  ...projectFields,
  slug: slugSchema,
  description: projectFields.description.default(''),
  paths: projectFields.paths.default([]),
});

/** The slug is the folder name and the prefix of every task ID, so it never changes. */
export const updateProjectSchema = z.object(projectFields).partial();

const wordingSchema = z.string().trim().max(60).regex(/^[^\n=]*[\p{L}\p{N}][^\n=]*$/u, 'needs a letter or number, and no = sign');

/** Each list has a name the developer uses and how the journal writes it. `baseWords` is what the edit started from, so names added meanwhile survive. */
const wordsSchema = z.array(z.array(wordingSchema).min(2).max(10)).max(300);
export const saveWordsSchema = z.object({ words: wordsSchema, baseWords: wordsSchema.default([]) });

export const agentNamesSchema = z
  .array(z.object({ name: wordingSchema.describe('What the developer and the code call it'), writtenAs: wordingSchema.describe('The plain wording you used for it in this entry') }))
  .max(20)
  .default([])
  .describe(
    "Names you replaced with plain words in this entry, such as { name: 'Jenkins', writtenAs: 'build server' }, so the developer finds it under both. Only names of products, services, repositories and the like, and only when the two mean the same thing"
  );

export const projectParamsSchema = z.object({ slug: slugSchema });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type SaveWordsInput = z.infer<typeof saveWordsSchema>;
export type AgentNames = z.infer<typeof agentNamesSchema>;
