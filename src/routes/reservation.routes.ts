import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as reservationController from '../controllers/reservation.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { idSchema } from '../schemas/common.schema';
import { createReservationSchema } from '../schemas/reservation.schema';

const router = Router();

router.use(requireAuth);
router.get('/mine', reservationController.listMine);
router.get(
  '/space/:id',
  requireRole(UserRole.ADMIN),
  validate(idSchema, 'params'),
  reservationController.listBySpace,
);
router.post('/', validate(createReservationSchema), reservationController.createReservation);
router.patch('/:id/cancel', validate(idSchema, 'params'), reservationController.cancelReservation);

export default router;
