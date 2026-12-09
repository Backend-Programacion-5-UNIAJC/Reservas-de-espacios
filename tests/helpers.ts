import bcrypt from 'bcryptjs';
import request from 'supertest';
import { UserRole } from '@prisma/client';
import { app } from '../src/app';
import { prisma } from '../src/lib/prisma';

export const PASSWORD = 'ReservaSegura123!';

export async function cleanDatabase() {
  await prisma.reservation.deleteMany();
  await prisma.space.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.course.deleteMany();
  await prisma.student.deleteMany();
  await prisma.instructor.deleteMany();
  await prisma.user.deleteMany();
}

export async function newUser(email: string) {
  await request(app).post('/auth/register').send({ name: 'Usuario Prueba', email, password: PASSWORD });
  const response = await request(app).post('/auth/login').send({ email, password: PASSWORD });
  return response.body.token as string;
}

export async function newStudent(email: string) {
  return newUser(email);
}

export async function newAdmin(email: string) {
  const password = await bcrypt.hash(PASSWORD, 4);
  const user = await prisma.user.create({
    data: { name: 'Administrador Prueba', email, password, role: UserRole.ADMIN },
  });
  const response = await request(app).post('/auth/login').send({ email, password: PASSWORD });
  return { token: response.body.token as string, userId: user.id };
}

export async function newInstructor(email: string) {
  const password = await bcrypt.hash(PASSWORD, 4);
  const user = await prisma.user.create({
    data: {
      name: 'Instructor Prueba',
      email,
      password,
      role: UserRole.INSTRUCTOR,
      instructor: { create: { name: 'Instructor Prueba', email } },
    },
    include: { instructor: true },
  });
  const response = await request(app).post('/auth/login').send({ email, password: PASSWORD });
  return {
    token: response.body.token as string,
    userId: user.id,
    instructorId: user.instructor?.id as number,
  };
}
