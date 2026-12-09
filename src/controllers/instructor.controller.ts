import { Request, Response } from 'express';
import * as instructorService from '../services/instructor.service';
import { AuthUser } from '../models/user.model';
import { IdParams } from '../schemas/common.schema';
import { ListInstructorsQuery } from '../schemas/instructor.schema';

export async function getInstructors(_req: Request, res: Response) {
  const { instructors, total } = await instructorService.listInstructors(
    res.locals.query as ListInstructorsQuery,
    res.locals.user as AuthUser,
  );
  res.set('X-Total-Count', String(total)).status(200).json(instructors);
}

export async function createInstructor(req: Request, res: Response) {
  res.status(201).json(await instructorService.createInstructor(req.body, res.locals.user as AuthUser));
}

export async function updateInstructor(req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await instructorService.updateInstructor(id, req.body, res.locals.user as AuthUser));
}

export async function deleteInstructor(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  await instructorService.deleteInstructor(id, res.locals.user as AuthUser);
  res.status(204).send();
}
