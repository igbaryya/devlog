import { z } from 'zod';

/** 1 is a rough day, 5 a great one. */
export const satisfactionSchema = z.number().int().min(1).max(5);

const checkInText = z
  .string()
  .trim()
  .max(8000)
  .refine((text) => !/^#{1,2}\s/m.test(text), 'use smaller headings: DevLog keeps the plan and how it went apart with these');

/** A field left out stays as it is. An empty text, or a null rating, takes it away. */
export const saveCheckInSchema = z.object({
  plan: checkInText.optional(),
  reflection: checkInText.optional(),
  satisfaction: satisfactionSchema.nullable().optional(),
});

export type SaveCheckInInput = z.infer<typeof saveCheckInSchema>;
