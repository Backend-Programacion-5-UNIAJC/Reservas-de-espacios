import { prisma } from '../lib/prisma';

export function findByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

export function findPublicById(id: number) {
  return prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      instructor: { select: { id: true } },
    },
  }).then((user) => {
    if (!user) return null;
    const { instructor, ...profile } = user;
    return { ...profile, instructorId: instructor?.id ?? null };
  });
}

export function createUser(name: string, email: string, password: string) {
  return prisma.user.create({
    data: {
      name,
      email,
      password,
      role: 'STUDENT',
      student: { create: { name, email } },
    },
  });
}
