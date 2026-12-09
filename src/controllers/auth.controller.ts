import { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { AuthUser } from '../models/user.model';

export async function register(req: Request, res: Response) {
  res.status(201).json(await authService.register(req.body));
}

export async function login(req: Request, res: Response) {
  res.status(200).json(await authService.login(req.body));
}

export async function me(_req: Request, res: Response) {
  res.status(200).json(await authService.getMe(res.locals.user as AuthUser));
}
