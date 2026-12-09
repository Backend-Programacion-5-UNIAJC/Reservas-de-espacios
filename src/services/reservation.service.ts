import { UserRole } from '@prisma/client';
import { AppError } from '../errors/app-error';
import { AuthUser } from '../models/user.model';
import * as reservationRepository from '../repositories/reservation.repository';
import { CreateReservationInput } from '../schemas/reservation.schema';

export async function createReservation(user: AuthUser, input: CreateReservationInput) {
  if (input.startAt.getTime() <= Date.now()) {
    throw new AppError(400, 'La fecha de inicio debe estar en el futuro', 'VALIDATION_ERROR');
  }
  if (input.endAt <= input.startAt) {
    throw new AppError(400, 'La fecha de fin debe ser posterior al inicio', 'VALIDATION_ERROR');
  }

  return reservationRepository.inTransaction(async (tx) => {
    const space = await reservationRepository.lockSpace(tx, input.spaceId);
    if (!space) throw new AppError(404, 'Espacio no encontrado', 'SPACE_NOT_FOUND');
    if (!space.isActive) throw new AppError(409, 'El espacio no está disponible para reservas', 'SPACE_INACTIVE');

    const conflict = await reservationRepository.findOverlap(
      tx,
      input.spaceId,
      input.startAt,
      input.endAt,
    );
    if (conflict) {
      throw new AppError(409, 'El espacio ya tiene una reserva en ese horario', 'TIME_SLOT_UNAVAILABLE');
    }

    return reservationRepository.create(tx, {
      userId: user.id,
      spaceId: input.spaceId,
      startAt: input.startAt,
      endAt: input.endAt,
    });
  });
}

export function listMine(user: AuthUser) {
  return reservationRepository.findByUser(user.id);
}

export async function cancelReservation(user: AuthUser, reservationId: number) {
  const reservation = await reservationRepository.findById(reservationId);
  if (!reservation) throw new AppError(404, 'Reserva no encontrada', 'RESERVATION_NOT_FOUND');
  if (user.role !== UserRole.ADMIN && reservation.userId !== user.id) {
    throw new AppError(403, 'Solo puede cancelar sus propias reservas', 'NOT_RESERVATION_OWNER');
  }
  if (reservation.status === 'CANCELLED') {
    throw new AppError(409, 'La reserva ya estaba cancelada', 'RESERVATION_ALREADY_CANCELLED');
  }
  return reservationRepository.cancel(reservationId);
}

export async function listBySpace(user: AuthUser, spaceId: number) {
  if (user.role !== UserRole.ADMIN) {
    throw new AppError(403, 'Solo un administrador puede consultar el calendario completo', 'FORBIDDEN');
  }
  return reservationRepository.findBySpace(spaceId);
}
