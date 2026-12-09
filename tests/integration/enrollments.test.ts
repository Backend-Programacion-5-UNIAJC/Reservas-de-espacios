import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase, newInstructor, newStudent } from '../helpers';

beforeEach(cleanDatabase);
afterAll(() => prisma.$disconnect());

const enroll = (token: string, courseId: number) => request(app)
  .post('/enrollments')
  .set('Authorization', `Bearer ${token}`)
  .send({ courseId });

it('matricula al estudiante y muestra solo sus matrículas', async () => {
  const course = await prisma.course.create({ data: { title: 'Backend', capacity: 2 } });
  const studentToken = await newStudent('student@test.com');
  const created = await enroll(studentToken, course.id);
  const mine = await request(app)
    .get('/enrollments/mine')
    .set('Authorization', `Bearer ${studentToken}`);

  expect(created.status).toBe(201);
  expect(created.body.course.title).toBe('Backend');
  expect(mine.status).toBe(200);
  expect(mine.body).toHaveLength(1);
  expect(mine.body[0].courseId).toBe(course.id);
});

it('rechaza matrículas duplicadas, cursos llenos y roles que no son STUDENT', async () => {
  const course = await prisma.course.create({ data: { title: 'Cupo único', capacity: 1 } });
  const student = await newStudent('student@test.com');
  const otherStudent = await newStudent('other@test.com');
  const instructor = await newInstructor('instructor@test.com');

  expect((await enroll(student, course.id)).status).toBe(201);
  const duplicate = await enroll(student, course.id);
  const full = await enroll(otherStudent, course.id);
  const forbidden = await enroll(instructor.token, course.id);
  const noToken = await request(app).post('/enrollments').send({ courseId: course.id });

  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('ALREADY_ENROLLED');
  expect(full.status).toBe(409);
  expect(full.body.error.code).toBe('COURSE_FULL');
  expect(forbidden.status).toBe(403);
  expect(noToken.status).toBe(401);
});

it('permite cancelar solo la matrícula propia y luego volver a matricularse', async () => {
  const course = await prisma.course.create({ data: { title: 'Backend', capacity: 1 } });
  const student = await newStudent('student@test.com');
  const otherStudent = await newStudent('other@test.com');
  const { body: enrollment } = await enroll(student, course.id);
  const forbidden = await request(app)
    .patch(`/enrollments/${enrollment.id}/cancel`)
    .set('Authorization', `Bearer ${otherStudent}`);
  const cancelled = await request(app)
    .patch(`/enrollments/${enrollment.id}/cancel`)
    .set('Authorization', `Bearer ${student}`);
  const reactivated = await enroll(student, course.id);

  expect(forbidden.status).toBe(403);
  expect(forbidden.body.error.code).toBe('NOT_ENROLLMENT_OWNER');
  expect(cancelled.status).toBe(200);
  expect(cancelled.body.status).toBe('CANCELLED');
  expect(reactivated.status).toBe(201);
  expect(reactivated.body.status).toBe('CONFIRMED');
});

it('solo confirma una solicitud concurrente por el último cupo', async () => {
  const course = await prisma.course.create({ data: { title: 'Cupo compartido', capacity: 1 } });
  const tokens = await Promise.all(
    ['a', 'b', 'c', 'd'].map((letter) => newStudent(`${letter}@concurrency.test`)),
  );
  const responses = await Promise.all(tokens.map((token) => enroll(token, course.id)));

  expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
  expect(responses.filter((response) => response.status === 409)).toHaveLength(3);
  expect(await prisma.enrollment.count({ where: { status: 'CONFIRMED' } })).toBe(1);
});
