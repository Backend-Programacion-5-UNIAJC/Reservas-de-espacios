import { Request, Response } from 'express';
import { AuthUser } from '../models/user.model';
import { IdParams } from '../schemas/common.schema';
import { ListSpacesQuery } from '../schemas/space.schema';
import * as spaceService from '../services/space.service';

export async function getSpaces(_req: Request, res: Response) {
  const { spaces, total } = await spaceService.listSpaces(res.locals.query as ListSpacesQuery);
  res.set('X-Total-Count', String(total)).status(200).json(spaces);
}

export async function getSpace(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await spaceService.getSpace(id));
}

export async function createSpace(req: Request, res: Response) {
  res.status(201).json(await spaceService.createSpace(req.body, res.locals.user as AuthUser));
}

export async function updateSpace(req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await spaceService.updateSpace(id, req.body, res.locals.user as AuthUser));
}

export async function deleteSpace(req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  await spaceService.deleteSpace(id, res.locals.user as AuthUser);
  res.status(204).send();
}
