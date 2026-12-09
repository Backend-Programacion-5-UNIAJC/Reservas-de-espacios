import { z } from 'zod';

const nameSchema = z.string().trim().min(2).max(100);
const emailSchema = z.string().trim().email().max(254).transform((email) => email.toLowerCase());

export const createInstructorSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: z.string().min(8).max(72),
});

export const updateInstructorSchema = z.object({
  name: nameSchema.optional(),
  email: emailSchema.optional(),
}).refine((value) => Object.keys(value).length > 0, 'Debe enviar al menos un campo');

export const listInstructorsSchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type InstructorInput = z.infer<typeof createInstructorSchema>;
export type InstructorUpdate = z.infer<typeof updateInstructorSchema>;
export type ListInstructorsQuery = z.infer<typeof listInstructorsSchema>;
