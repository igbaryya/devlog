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

export const projectParamsSchema = z.object({ slug: slugSchema });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
