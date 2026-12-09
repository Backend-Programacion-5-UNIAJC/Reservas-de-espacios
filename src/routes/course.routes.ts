import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as courseController from '../controllers/course.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { idSchema } from '../schemas/common.schema';
import { createCourseSchema, listCoursesSchema, updateCourseSchema } from '../schemas/course.schema';

const router = Router();

router.get('/', validate(listCoursesSchema, 'query'), courseController.getCourses);
router.get('/:id', validate(idSchema, 'params'), courseController.getCourse);
router.post(
  '/',
  requireAuth,
  requireRole(UserRole.INSTRUCTOR, UserRole.ADMIN),
  validate(createCourseSchema),
  courseController.createCourse,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole(UserRole.INSTRUCTOR, UserRole.ADMIN),
  validate(idSchema, 'params'),
  validate(updateCourseSchema),
  courseController.updateCourse,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole(UserRole.INSTRUCTOR, UserRole.ADMIN),
  validate(idSchema, 'params'),
  courseController.deleteCourse,
);

export default router;
