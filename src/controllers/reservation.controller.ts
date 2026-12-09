import { Request, Response } from 'express';
import { AuthUser } from '../models/user.model';
import { IdParams } from '../schemas/common.schema';
import * as reservationService from '../services/reservation.service';

export async function createReservation(req: Request, res: Response) {
  const reservation = await reservationService.createReservation(res.locals.user as AuthUser, req.body);
  res.status(201).json(reservation);
}

export async function listMine(_req: Request, res: Response) {
  res.status(200).json(await reservationService.listMine(res.locals.user as AuthUser));
}

export async function cancelReservation(req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(
    await reservationService.cancelReservation(res.locals.user as AuthUser, id),
  );
}

export async function listBySpace(_req: Request, res: Response) {
  const { id } = res.locals.params as IdParams;
  res.status(200).json(await reservationService.listBySpace(res.locals.user as AuthUser, id));
}
