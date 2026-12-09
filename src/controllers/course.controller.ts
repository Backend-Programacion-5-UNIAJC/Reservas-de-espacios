import { Request, Response } from 'express';
import * as courseService from '../services/course.service';
import { AuthUser } from '../models/user.model';
import { IdParams } from '../schemas/common.schema';
import { ListCoursesQuery } from '../schemas/course.schema';

export async function getCourses(_req: Request, res: Response) {
  const { courses, total } = await courseService.listCourses(res.locals.query as ListCoursesQuery);
  res.set('X-Total-Count', String(total)).status(200).json(courses);
}

export async function getCourse(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await courseService.getCourse(id));
}

export async function createCourse(req: Request, res: Response) {
  res.status(201).json(await courseService.createCourse(req.body, res.locals.user as AuthUser));
}

export async function updateCourse(req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await courseService.updateCourse(id, req.body, res.locals.user as AuthUser));
}

export async function deleteCourse(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  await courseService.deleteCourse(id, res.locals.user as AuthUser);
  res.status(204).send();
}
