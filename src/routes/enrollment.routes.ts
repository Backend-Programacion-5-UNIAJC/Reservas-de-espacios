import { Router } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller';
import { requireAuth } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { idSchema } from '../schemas/common.schema';
import { createEnrollmentSchema } from '../schemas/enrollment.schema';

const router = Router();

router.use(requireAuth);
router.get('/mine', enrollmentController.listMine);
router.get('/course/:id', validate(idSchema, 'params'), enrollmentController.listByCourse);
router.post('/', validate(createEnrollmentSchema), enrollmentController.enroll);
router.patch('/:id/cancel', validate(idSchema, 'params'), enrollmentController.cancelMine);

export default router;
