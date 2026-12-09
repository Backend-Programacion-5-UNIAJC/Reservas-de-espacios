import { prisma } from '../lib/prisma';

export function findByUserId(userId: number) {
  return prisma.student.findUnique({ where: { userId } });
}
