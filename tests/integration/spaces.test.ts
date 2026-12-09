import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase, newAdmin, newUser } from '../helpers';

beforeEach(cleanDatabase);
afterAll(() => prisma.$disconnect());

it('busca y pagina espacios; rechaza páginas inválidas', async () => {
  await prisma.space.createMany({
    data: [
      { code: 'AULA-101', name: 'Aula 101', location: 'Bloque A', capacity: 30 },
      { code: 'AULA-102', name: 'Aula 102', location: 'Bloque A', capacity: 25 },
      { code: 'LAB-02', name: 'Laboratorio 02', location: 'Bloque C', capacity: 24 },
    ],
  });

  const response = await request(app).get('/spaces?search=aula&page=1&limit=1');
  const invalid = await request(app).get('/spaces?page=0');

  expect(response.status).toBe(200);
  expect(response.body).toHaveLength(1);
  expect(response.headers['x-total-count']).toBe('2');
  expect(invalid.status).toBe(400);
});

it('solo ADMIN crea espacios y un código duplicado responde 409', async () => {
  const userToken = await newUser('user@test.com');
  const admin = await newAdmin('admin@test.com');
  const space = { code: 'Sala-01', name: 'Sala de estudio', location: 'Bloque A', capacity: 8 };
  const forbidden = await request(app)
    .post('/spaces')
    .set('Authorization', `Bearer ${userToken}`)
    .send(space);
  const created = await request(app)
    .post('/spaces')
    .set('Authorization', `Bearer ${admin.token}`)
    .send(space);
  const duplicate = await request(app)
    .post('/spaces')
    .set('Authorization', `Bearer ${admin.token}`)
    .send({ ...space, code: 'SALA-01' });

  expect(forbidden.status).toBe(403);
  expect(created.status).toBe(201);
  expect(created.body.code).toBe('SALA-01');
  expect(duplicate.status).toBe(409);
  expect(duplicate.body.error.code).toBe('SPACE_CODE_TAKEN');
});
