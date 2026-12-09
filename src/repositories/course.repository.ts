import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { CourseInput, CourseUpdate, ListCoursesQuery } from '../schemas/course.schema';

const courseInclude = {
  instructor: { select: { id: true, name: true, email: true } },
  _count: { select: { enrollments: { where: { status: 'CONFIRMED' as const } } } },
};

export function findPage({ search, page, limit }: ListCoursesQuery) {
  const where: Prisma.CourseWhereInput = search
    ? { title: { contains: search, mode: 'insensitive' } }
    : {};

  return Promise.all([
    prisma.course.findMany({
      where,
      orderBy: { id: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      include: courseInclude,
    }),
    prisma.course.count({ where }),
  ]);
}

export function findById(id: number) {
  return prisma.course.findUnique({ where: { id }, include: courseInclude });
}

export function create(data: CourseInput, instructorId: number | null) {
  return prisma.course.create({
    data: { title: data.title, capacity: data.capacity, instructorId },
    include: courseInclude,
  });
}

export function inTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(work);
}

export async function lockCourse(tx: Prisma.TransactionClient, id: number) {
  const rows = await tx.$queryRaw<Array<{ id: number; capacity: number; instructorId: number | null }>>`
    SELECT id, capacity, "instructorId" FROM "Course" WHERE id = ${id} FOR UPDATE`;
  return rows[0] ?? null;
}

export function countConfirmedEnrollments(tx: Prisma.TransactionClient, id: number) {
  return tx.enrollment.count({ where: { courseId: id, status: 'CONFIRMED' } });
}

export function countEnrollments(tx: Prisma.TransactionClient, id: number) {
  return tx.enrollment.count({ where: { courseId: id } });
}

export function update(tx: Prisma.TransactionClient, id: number, data: CourseUpdate) {
  return tx.course.update({ where: { id }, data, include: courseInclude });
}

export function remove(tx: Prisma.TransactionClient, id: number) {
  return tx.course.delete({ where: { id } });
}
