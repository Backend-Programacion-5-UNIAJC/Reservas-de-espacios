import { z } from 'zod';

export const createReservationSchema = z.object({
  spaceId: z.number().int().positive(),
  startAt: z.string().datetime({ offset: true }).transform((value) => new Date(value)),
  endAt: z.string().datetime({ offset: true }).transform((value) => new Date(value)),
}).superRefine((reservation, context) => {
  if (reservation.startAt.getTime() <= Date.now()) {
    context.addIssue({
      code: 'custom',
      path: ['startAt'],
      message: 'La fecha de inicio debe estar en el futuro',
    });
  }
  if (reservation.endAt <= reservation.startAt) {
    context.addIssue({
      code: 'custom',
      path: ['endAt'],
      message: 'La fecha de fin debe ser posterior al inicio',
    });
  }
});

export type CreateReservationInput = z.infer<typeof createReservationSchema>;
