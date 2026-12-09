import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase, newUser, PASSWORD } from '../helpers';

beforeEach(cleanDatabase);
afterAll(() => prisma.$disconnect());

const account = { name: 'Ana Torres', email: 'ana@test.com', password: PASSWORD };

it('expone health y documentación de espacios y reservas', async () => {
  const [health, docs] = await Promise.all([
    request(app).get('/health'),
    request(app).get('/api-docs.json'),
  ]);

  expect(health.status).toBe(200);
  expect(health.body.status).toBe('ok');
  expect(docs.status).toBe(200);
  expect(docs.body.paths).toHaveProperty('/spaces');
  expect(docs.body.paths).toHaveProperty('/reservations');
  expect(docs.body.paths).toHaveProperty('/courses');
  expect(docs.body.paths).toHaveProperty('/instructors');
  expect(docs.body.paths).toHaveProperty('/enrollments');
  expect(docs.body.components.schemas).toHaveProperty('SpaceInput');
  expect(docs.body.components.schemas).toHaveProperty('ReservationInput');
  expect(docs.body.components.schemas).toHaveProperty('CourseInput');
  expect(docs.body.components.schemas).toHaveProperty('InstructorInput');
  expect(docs.body.components.schemas).toHaveProperty('EnrollmentInput');
  expect(docs.body.paths['/reservations'].post.requestBody.content['application/json'].schema.$ref)
    .toBe('#/components/schemas/ReservationInput');
});

it('registra estudiante con rol seguro y nunca expone el hash', async () => {
  const response = await request(app).post('/auth/register').send({ ...account, role: 'ADMIN' });
  const saved = await prisma.user.findUniqueOrThrow({ where: { email: account.email } });
  const student = await prisma.student.findUnique({ where: { userId: saved.id } });

  expect(response.status).toBe(201);
  expect(response.body.role).toBe('STUDENT');
  expect(response.body).not.toHaveProperty('password');
  expect(saved.password).not.toBe(account.password);
  expect(student).toMatchObject({ name: account.name, email: account.email });
});

it('rechaza correo duplicado y datos inválidos con formato uniforme', async () => {
  await request(app).post('/auth/register').send(account);
  const duplicate = await request(app).post('/auth/register').send(account);
  const invalid = await request(app).post('/auth/register').send({ name: 'A', email: 'bad' });

  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('EMAIL_TAKEN');
  expect(invalid.status).toBe(400);
  expect(invalid.body.error).toHaveProperty('details');
});

it('autentica y protege el endpoint de perfil', async () => {
  const token = await newUser('luis@test.com');
  const profile = await request(app).get('/auth/me').set('Authorization', `Bearer ${token}`);
  const noToken = await request(app).get('/auth/me');

  expect(profile.status).toBe(200);
  expect(profile.body.email).toBe('luis@test.com');
  expect(profile.body).not.toHaveProperty('password');
  expect(noToken.status).toBe(401);
});

it('responde 404 con formato estándar para rutas inexistentes y 400 para JSON roto', async () => {
  const missing = await request(app).get('/no-existe');
  const malformed = await request(app)
    .post('/auth/register')
    .set('Content-Type', 'application/json')
    .send('{"broken":');

  expect(missing.status).toBe(404);
  expect(missing.body.error).toHaveProperty('code');
  expect(malformed.status).toBe(400);
  expect(malformed.body.error.code).toBe('INVALID_JSON');
});
