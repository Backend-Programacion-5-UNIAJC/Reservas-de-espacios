import { z } from 'zod';

const codeSchema = z.string()
  .trim()
  .min(2)
  .max(30)
  .regex(/^[A-Za-z0-9_-]+$/, 'El código solo acepta letras, números, guion y guion bajo')
  .transform((value) => value.toUpperCase());

export const createSpaceSchema = z.object({
  code: codeSchema,
  name: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(150),
  capacity: z.number().int().positive().max(10000),
});

export const updateSpaceSchema = z.object({
  code: codeSchema.optional(),
  name: z.string().trim().min(2).max(100).optional(),
  location: z.string().trim().min(2).max(150).optional(),
  capacity: z.number().int().positive().max(10000).optional(),
  isActive: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, 'Debe enviar al menos un campo');

export const listSpacesSchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type SpaceInput = z.infer<typeof createSpaceSchema>;
export type SpaceUpdate = z.infer<typeof updateSpaceSchema>;
export type ListSpacesQuery = z.infer<typeof listSpacesSchema>;
