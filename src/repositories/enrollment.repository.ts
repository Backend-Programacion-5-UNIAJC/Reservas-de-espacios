import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';

export type Transaction = Prisma.TransactionClient;

export function inTransaction<T>(work: (tx: Transaction) => Promise<T>) {
  return prisma.$transaction(work);
}

export async function lockCourse(tx: Transaction, courseId: number) {
  const rows = await tx.$queryRaw<Array<{ id: number; capacity: number }>>`
    SELECT id, capacity FROM "Course" WHERE id = ${courseId} FOR UPDATE`;
  return rows[0] ?? null;
}

export function findByStudentAndCourse(tx: Transaction, studentId: number, courseId: number) {
  return tx.enrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId } },
  });
}

export function countConfirmed(tx: Transaction, courseId: number) {
  return tx.enrollment.count({ where: { courseId, status: 'CONFIRMED' } });
}

export function confirm(tx: Transaction, studentId: number, courseId: number) {
  return tx.enrollment.upsert({
    where: { studentId_courseId: { studentId, courseId } },
    update: { status: 'CONFIRMED', enrolledAt: new Date() },
    create: { studentId, courseId },
    include: { course: { select: { id: true, title: true } } },
  });
}

export function findById(tx: Transaction, id: number) {
  return tx.enrollment.findUnique({ where: { id } });
}

export function cancel(tx: Transaction, id: number) {
  return tx.enrollment.update({
    where: { id },
    data: { status: 'CANCELLED' },
    include: { course: { select: { id: true, title: true } } },
  });
}

export function findByStudent(studentId: number) {
  return prisma.enrollment.findMany({
    where: { studentId },
    orderBy: { enrolledAt: 'desc' },
    include: { course: { select: { id: true, title: true } } },
  });
}

export function findByCourse(courseId: number) {
  return prisma.enrollment.findMany({
    where: { courseId, status: 'CONFIRMED' },
    orderBy: { enrolledAt: 'asc' },
    include: { student: { select: { id: true, name: true, email: true } } },
  });
}
