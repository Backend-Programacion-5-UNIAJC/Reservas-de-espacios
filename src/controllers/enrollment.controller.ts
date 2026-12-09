import { Request, Response } from 'express';
import { AuthUser } from '../models/user.model';
import { IdParams } from '../schemas/common.schema';
import { CreateEnrollmentInput } from '../schemas/enrollment.schema';
import * as enrollmentService from '../services/enrollment.service';

export async function enroll(_req: Request, res: Response) {
  const { courseId } = _req.body as CreateEnrollmentInput;
  const result = await enrollmentService.enroll(res.locals.user as AuthUser, courseId);
  res.status(201).json(result);
}

export async function listMine(_req: Request, res: Response) {
  res.status(200).json(await enrollmentService.listMine(res.locals.user as AuthUser));
}

export async function cancelMine(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await enrollmentService.cancelMine(res.locals.user as AuthUser, id));
}

export async function listByCourse(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await enrollmentService.listByCourse(res.locals.user as AuthUser, id));
}
