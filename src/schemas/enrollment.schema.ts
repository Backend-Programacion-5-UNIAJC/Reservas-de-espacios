import { z } from 'zod';

export const createEnrollmentSchema = z.object({
  courseId: z.number().int().positive(),
});

export type CreateEnrollmentInput = z.infer<typeof createEnrollmentSchema>;
