import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export type Transaction = Prisma.TransactionClient;

export function inTransaction<T>(work: (tx: Transaction) => Promise<T>) {
  return prisma.$transaction(work);
}

export async function lockSpace(tx: Transaction, spaceId: number) {
  const rows = await tx.$queryRaw<Array<{ id: number; isActive: boolean }>>`
    SELECT id, "isActive" FROM "Space" WHERE id = ${spaceId} FOR UPDATE`;
  return rows[0] ?? null;
}

export function findOverlap(tx: Transaction, spaceId: number, startAt: Date, endAt: Date) {
  return tx.reservation.findFirst({
    where: {
      spaceId,
      status: 'CONFIRMED',
      startAt: { lt: endAt },
      endAt: { gt: startAt },
    },
    select: { id: true },
  });
}

export function create(
  tx: Transaction,
  data: { userId: number; spaceId: number; startAt: Date; endAt: Date },
) {
  return tx.reservation.create({
    data,
    include: { space: { select: { id: true, code: true, name: true, location: true, capacity: true } } },
  });
}

export function findById(id: number) {
  return prisma.reservation.findUnique({ where: { id } });
}

export function cancel(id: number) {
  return prisma.reservation.update({
    where: { id },
    data: { status: 'CANCELLED' },
    include: { space: { select: { id: true, code: true, name: true, location: true, capacity: true } } },
  });
}

export function findByUser(userId: number) {
  return prisma.reservation.findMany({
    where: { userId },
    orderBy: { startAt: 'asc' },
    include: { space: { select: { id: true, code: true, name: true, location: true, capacity: true } } },
  });
}

export function findBySpace(spaceId: number) {
  return prisma.reservation.findMany({
    where: { spaceId, status: 'CONFIRMED' },
    orderBy: { startAt: 'asc' },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
}
