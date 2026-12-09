import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as instructorController from '../controllers/instructor.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { idSchema } from '../schemas/common.schema';
import {
  createInstructorSchema,
  listInstructorsSchema,
  updateInstructorSchema,
} from '../schemas/instructor.schema';

const router = Router();

router.use(requireAuth, requireRole(UserRole.ADMIN));
router.get('/', validate(listInstructorsSchema, 'query'), instructorController.getInstructors);
router.post('/', validate(createInstructorSchema), instructorController.createInstructor);
router.patch(
  '/:id',
  validate(idSchema, 'params'),
  validate(updateInstructorSchema),
  instructorController.updateInstructor,
);
router.delete('/:id', validate(idSchema, 'params'), instructorController.deleteInstructor);

export default router;
