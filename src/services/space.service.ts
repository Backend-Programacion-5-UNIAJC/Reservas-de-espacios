import { Prisma, UserRole } from '@prisma/client';
import { AppError } from '../errors/app-error';
import { AuthUser } from '../models/user.model';
import * as spaceRepository from '../repositories/space.repository';
import { ListSpacesQuery, SpaceInput, SpaceUpdate } from '../schemas/space.schema';

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function assertAdmin(user: AuthUser, message: string) {
  if (user.role !== UserRole.ADMIN) throw new AppError(403, message, 'FORBIDDEN');
}

export async function listSpaces(query: ListSpacesQuery) {
  const [spaces, total] = await spaceRepository.findPage(query);
  return { spaces, total };
}

export async function getSpace(id: number) {
  const space = await spaceRepository.findById(id);
  if (!space) throw new AppError(404, 'Espacio no encontrado', 'SPACE_NOT_FOUND');
  return space;
}

export async function createSpace(input: SpaceInput, user: AuthUser) {
  assertAdmin(user, 'Solo un administrador puede crear espacios');
  try {
    return await spaceRepository.create(input);
  } catch (error) {
    if (isUniqueConflict(error)) throw new AppError(409, 'El código del espacio ya existe', 'SPACE_CODE_TAKEN');
    throw error;
  }
}

export async function updateSpace(id: number, input: SpaceUpdate, user: AuthUser) {
  assertAdmin(user, 'Solo un administrador puede modificar espacios');
  await getSpace(id);
  try {
    return await spaceRepository.update(id, input);
  } catch (error) {
    if (isUniqueConflict(error)) throw new AppError(409, 'El código del espacio ya existe', 'SPACE_CODE_TAKEN');
    throw error;
  }
}

export async function deleteSpace(id: number, user: AuthUser) {
  assertAdmin(user, 'Solo un administrador puede eliminar espacios');
  await spaceRepository.inTransaction(async (tx) => {
    const space = await spaceRepository.lockSpace(tx, id);
    if (!space) throw new AppError(404, 'Espacio no encontrado', 'SPACE_NOT_FOUND');
    if (await spaceRepository.countReservations(tx, id) > 0) {
      throw new AppError(409, 'No se puede eliminar un espacio con reservas registradas', 'SPACE_HAS_RESERVATIONS');
    }
    await spaceRepository.remove(tx, id);
  });
}
