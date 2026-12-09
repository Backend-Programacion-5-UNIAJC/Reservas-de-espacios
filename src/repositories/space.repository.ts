import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { ListSpacesQuery, SpaceInput, SpaceUpdate } from '../schemas/space.schema';

export function findPage({ search, page, limit }: ListSpacesQuery) {
  const where: Prisma.SpaceWhereInput = search
    ? {
      OR: [
        { code: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { location: { contains: search, mode: 'insensitive' } },
      ],
    }
    : {};

  return Promise.all([
    prisma.space.findMany({
      where,
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.space.count({ where }),
  ]);
}

export function findById(id: number) {
  return prisma.space.findUnique({ where: { id } });
}

export function create(data: SpaceInput) {
  return prisma.space.create({ data });
}

export function update(id: number, data: SpaceUpdate) {
  return prisma.space.update({ where: { id }, data });
}

export function inTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(work);
}

export async function lockSpace(tx: Prisma.TransactionClient, id: number) {
  const rows = await tx.$queryRaw<Array<{ id: number; isActive: boolean }>>`
    SELECT id, "isActive" FROM "Space" WHERE id = ${id} FOR UPDATE`;
  return rows[0] ?? null;
}

export function countReservations(tx: Prisma.TransactionClient, spaceId: number) {
  return tx.reservation.count({ where: { spaceId } });
}

export function remove(tx: Prisma.TransactionClient, id: number) {
  return tx.space.delete({ where: { id } });
}
