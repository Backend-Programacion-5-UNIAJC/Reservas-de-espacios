import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase } from '../helpers';

beforeAll(cleanDatabase);
afterAll(() => prisma.$disconnect());

it('bloquea el intento fallido número once durante la ventana', async () => {
  const attempts = await Promise.all(
    Array.from({ length: 11 }, () =>
      request(app).post('/auth/login').send({ email: 'missing@test.com', password: 'wrong-password' })),
  );

  expect(attempts.slice(0, 10).every((response) => response.status === 401)).toBe(true);
  expect(attempts[10].status).toBe(429);
});
