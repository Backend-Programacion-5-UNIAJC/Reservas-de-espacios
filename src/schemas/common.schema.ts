import { z } from 'zod';

export const idSchema = z.object({
  id: z.coerce.number().int().positive('id debe ser un entero positivo'),
});

export type IdParams = z.infer<typeof idSchema>;
