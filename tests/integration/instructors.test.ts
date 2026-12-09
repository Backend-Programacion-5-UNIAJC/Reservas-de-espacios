import bcrypt from 'bcryptjs';
import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase, newAdmin, newUser } from '../helpers';

beforeEach(cleanDatabase);
afterAll(() => prisma.$disconnect());

it('ADMIN crea cuentas de instructor y no expone las contraseñas', async () => {
  const admin = await newAdmin('admin@test.com');
  const input = { name: 'María Docente', email: 'Maria@Test.com', password: 'Temporal123!' };
  const normalizedEmail = input.email.toLowerCase();
  const created = await request(app)
    .post('/instructors')
    .set('Authorization', `Bearer ${admin.token}`)
    .send(input);
  const savedUser = await prisma.user.findUniqueOrThrow({ where: { email: normalizedEmail } });
  const login = await request(app).post('/auth/login').send({ email: input.email, password: input.password });

  expect(created.status).toBe(201);
  expect(created.body).toMatchObject({ name: input.name, email: normalizedEmail, _count: { courses: 0 } });
  expect(created.body).not.toHaveProperty('password');
  expect(savedUser.role).toBe('INSTRUCTOR');
  expect(await bcrypt.compare(input.password, savedUser.password)).toBe(true);
  expect(login.status).toBe(200);
});

it('restringe instructores a ADMIN y sincroniza los datos de cuenta', async () => {
  const admin = await newAdmin('admin@test.com');
  const userToken = await newUser('user@test.com');
  const created = await request(app)
    .post('/instructors')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Docente Uno', email: 'docente@test.com', password: 'Temporal123!' });
  const forbidden = await request(app)
    .get('/instructors')
    .set('Authorization', `Bearer ${userToken}`);
  const updated = await request(app)
    .patch(`/instructors/${created.body.id}`)
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Docente Actualizado', email: 'actualizado@test.com' });
  const savedUser = await prisma.user.findUniqueOrThrow({ where: { id: created.body.userId } });

  expect(forbidden.status).toBe(403);
  expect(updated.status).toBe(200);
  expect(savedUser.name).toBe('Docente Actualizado');
  expect(savedUser.email).toBe('actualizado@test.com');
});

it('no elimina instructores con cursos asignados y elimina cuentas sin actividad', async () => {
  const admin = await newAdmin('admin@test.com');
  const created = await request(app)
    .post('/instructors')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ name: 'Docente', email: 'docente@test.com', password: 'Temporal123!' });
  const course = await prisma.course.create({
    data: { title: 'Curso asignado', capacity: 10, instructorId: created.body.id },
  });
  const blocked = await request(app)
    .delete(`/instructors/${created.body.id}`)
    .set('Authorization', `Bearer ${admin.token}`);
  await prisma.course.delete({ where: { id: course.id } });
  const deleted = await request(app)
    .delete(`/instructors/${created.body.id}`)
    .set('Authorization', `Bearer ${admin.token}`);
  const account = await prisma.user.findUnique({ where: { id: created.body.userId } });

  expect(blocked.status).toBe(409);
  expect(blocked.body.error.code).toBe('INSTRUCTOR_HAS_COURSES');
  expect(deleted.status).toBe(204);
  expect(account).toBeNull();
});
