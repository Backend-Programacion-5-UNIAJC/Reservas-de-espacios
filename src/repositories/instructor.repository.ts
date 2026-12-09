import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { InstructorInput, InstructorUpdate, ListInstructorsQuery } from '../schemas/instructor.schema';

const instructorInclude = {
  _count: { select: { courses: true } },
};

export function findPage({ search, page, limit }: ListInstructorsQuery) {
  const where: Prisma.InstructorWhereInput = search
    ? {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    }
    : {};

  return Promise.all([
    prisma.instructor.findMany({
      where,
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: instructorInclude,
    }),
    prisma.instructor.count({ where }),
  ]);
}

export function findById(id: number) {
  return prisma.instructor.findUnique({ where: { id }, include: instructorInclude });
}

export function findByUserId(userId: number) {
  return prisma.instructor.findUnique({ where: { userId } });
}

export function create(input: Omit<InstructorInput, 'password'>, password: string) {
  return prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: input.name, email: input.email, password, role: 'INSTRUCTOR' },
    });
    return tx.instructor.create({
      data: { name: input.name, email: input.email, userId: user.id },
      include: instructorInclude,
    });
  });
}

export function update(id: number, userId: number, input: InstructorUpdate) {
  return prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: input });
    return tx.instructor.update({ where: { id }, data: input, include: instructorInclude });
  });
}

export function inTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(work);
}

export function countCourses(tx: Prisma.TransactionClient, instructorId: number) {
  return tx.course.count({ where: { instructorId } });
}

export async function lockInstructor(tx: Prisma.TransactionClient, id: number) {
  const rows = await tx.$queryRaw<Array<{ id: number; userId: number }>>`
    SELECT id, "userId" FROM "Instructor" WHERE id = ${id} FOR UPDATE`;
  return rows[0] ?? null;
}

export function countReservations(tx: Prisma.TransactionClient, userId: number) {
  return tx.reservation.count({ where: { userId } });
}

export function countStudentEnrollments(tx: Prisma.TransactionClient, userId: number) {
  return tx.enrollment.count({ where: { student: { userId } } });
}

export function removeUser(tx: Prisma.TransactionClient, userId: number) {
  return tx.user.delete({ where: { id: userId } });
}
