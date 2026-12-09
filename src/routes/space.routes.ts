import { Router } from 'express';
import { UserRole } from '@prisma/client';
import * as spaceController from '../controllers/space.controller';
import { requireAuth, requireRole } from '../middlewares/auth.middleware';
import { validate } from '../middlewares/validate.middleware';
import { idSchema } from '../schemas/common.schema';
import { createSpaceSchema, listSpacesSchema, updateSpaceSchema } from '../schemas/space.schema';

const router = Router();

router.get('/', validate(listSpacesSchema, 'query'), spaceController.getSpaces);
router.get('/:id', validate(idSchema, 'params'), spaceController.getSpace);
router.post(
  '/',
  requireAuth,
  requireRole(UserRole.ADMIN),
  validate(createSpaceSchema),
  spaceController.createSpace,
);
router.patch(
  '/:id',
  requireAuth,
  requireRole(UserRole.ADMIN),
  validate(idSchema, 'params'),
  validate(updateSpaceSchema),
  spaceController.updateSpace,
);
router.delete(
  '/:id',
  requireAuth,
  requireRole(UserRole.ADMIN),
  validate(idSchema, 'params'),
  spaceController.deleteSpace,
);

export default router;
