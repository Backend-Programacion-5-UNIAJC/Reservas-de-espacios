import request from 'supertest';
import { UserRole } from '@prisma/client';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase, newAdmin, newInstructor, newUser } from '../helpers';

beforeEach(cleanDatabase);
afterAll(() => prisma.$disconnect());

it('lista y busca cursos con instructor y capacidad ocupada', async () => {
  const instructor = await newInstructor('docente@test.com');
  const created = await request(app)
    .post('/courses')
    .set('Authorization', `Bearer ${instructor.token}`)
    .send({ title: 'Programación Web', capacity: 25 });
  const response = await request(app).get('/courses?search=programación&page=1&limit=5');

  expect(created.status).toBe(201);
  expect(created.body.instructorId).toBe(instructor.instructorId);
  expect(response.status).toBe(200);
  expect(response.body).toHaveLength(1);
  expect(response.body[0].instructor.name).toBe('Instructor Prueba');
  expect(response.body[0].enrolled).toBe(0);
  expect(response.headers['x-total-count']).toBe('1');
});

it('permite gestionar cursos al propietario y ADMIN, pero no a otros usuarios', async () => {
  const owner = await newInstructor('owner@test.com');
  const other = await newInstructor('other@test.com');
  const admin = await newAdmin('admin@test.com');
  const student = await newUser('student@test.com');
  const created = await request(app)
    .post('/courses')
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ title: 'Backend', capacity: 20 });
  const ownerUpdate = await request(app)
    .patch(`/courses/${created.body.id}`)
    .set('Authorization', `Bearer ${owner.token}`)
    .send({ title: 'Backend avanzado' });
  const foreignUpdate = await request(app)
    .patch(`/courses/${created.body.id}`)
    .set('Authorization', `Bearer ${other.token}`)
    .send({ title: 'No autorizado' });
  const forbiddenCreate = await request(app)
    .post('/courses')
    .set('Authorization', `Bearer ${student}`)
    .send({ title: 'Otro curso', capacity: 10 });
  const adminUpdate = await request(app)
    .patch(`/courses/${created.body.id}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ capacity: 30 });

  expect(created.status).toBe(201);
  expect(ownerUpdate.status).toBe(200);
  expect(foreignUpdate.status).toBe(403);
  expect(forbiddenCreate.status).toBe(403);
  expect(adminUpdate.status).toBe(200);
  expect(adminUpdate.body.capacity).toBe(30);
});

it('rechaza eliminar cursos con matrículas existentes', async () => {
  const instructor = await newInstructor('owner@test.com');
  const studentEmail = 'student@test.com';
  const studentUser = await prisma.user.create({
    data: {
      name: 'Estudiante',
      email: studentEmail,
      password: 'hash',
      role: UserRole.STUDENT,
      student: { create: { name: 'Estudiante', email: studentEmail } },
    },
    include: { student: true },
  });
  const course = await prisma.course.create({
    data: { title: 'Curso matriculado', capacity: 10, instructorId: instructor.instructorId },
  });
  await prisma.enrollment.create({
    data: { courseId: course.id, studentId: studentUser.student!.id },
  });
  const response = await request(app)
    .delete(`/courses/${course.id}`)
    .set('Authorization', `Bearer ${instructor.token}`);

  expect(response.status).toBe(409);
  expect(response.body.error.code).toBe('COURSE_HAS_ENROLLMENTS');
});
