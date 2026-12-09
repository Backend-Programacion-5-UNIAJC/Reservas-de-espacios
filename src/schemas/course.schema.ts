import { z } from 'zod';

export const createCourseSchema = z.object({
  title: z.string().trim().min(2).max(120),
  capacity: z.number().int().positive().max(10000),
  instructorId: z.number().int().positive().nullable().optional(),
});

export const updateCourseSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  capacity: z.number().int().positive().max(10000).optional(),
  instructorId: z.number().int().positive().nullable().optional(),
}).refine((value) => Object.keys(value).length > 0, 'Debe enviar al menos un campo');

export const listCoursesSchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type CourseInput = z.infer<typeof createCourseSchema>;
export type CourseUpdate = z.infer<typeof updateCourseSchema>;
export type ListCoursesQuery = z.infer<typeof listCoursesSchema>;
