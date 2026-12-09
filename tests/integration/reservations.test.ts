import request from 'supertest';
import { app } from '../../src/app';
import { prisma } from '../../src/lib/prisma';
import { cleanDatabase, newAdmin, newUser } from '../helpers';

beforeEach(cleanDatabase);
afterAll(() => prisma.$disconnect());

function futureInterval(offsetHours = 24) {
  const startAt = new Date(Date.now() + offsetHours * 60 * 60 * 1000);
  const endAt = new Date(startAt.getTime() + 60 * 60 * 1000);
  return { startAt: startAt.toISOString(), endAt: endAt.toISOString() };
}

it('impide cruces de horario en el mismo espacio y permite cancelar la reserva propia', async () => {
  const space = await prisma.space.create({
    data: { code: 'SALA-01', name: 'Sala 1', location: 'Bloque A', capacity: 12 },
  });
  const ana = await newUser('ana@test.com');
  const luis = await newUser('luis@test.com');
  const body = { spaceId: space.id, ...futureInterval() };
  const reserve = (token: string, reservation = body) => request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${token}`)
    .send(reservation);

  const created = await reserve(ana);
  const myReservations = await request(app)
    .get('/reservations/mine')
    .set('Authorization', `Bearer ${ana}`);
  const conflict = await reserve(luis);
  const forbiddenCancel = await request(app)
    .patch(`/reservations/${created.body.id}/cancel`)
    .set('Authorization', `Bearer ${luis}`);
  const cancelled = await request(app)
    .patch(`/reservations/${created.body.id}/cancel`)
    .set('Authorization', `Bearer ${ana}`);
  const rebooked = await reserve(luis);

  expect(created.status).toBe(201);
  expect(myReservations.status).toBe(200);
  expect(myReservations.body).toHaveLength(1);
  expect(conflict.status).toBe(409);
  expect(conflict.body.error.code).toBe('TIME_SLOT_UNAVAILABLE');
  expect(forbiddenCancel.status).toBe(403);
  expect(forbiddenCancel.body.error.code).toBe('NOT_RESERVATION_OWNER');
  expect(cancelled.body.status).toBe('CANCELLED');
  expect(rebooked.status).toBe(201);
});

it('valida fechas, exige sesión y rechaza espacios inexistentes', async () => {
  const user = await newUser('user@test.com');
  const past = new Date(Date.now() - 60_000).toISOString();
  const invalid = await request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${user}`)
    .send({ spaceId: 1, startAt: past, endAt: new Date().toISOString() });
  const noToken = await request(app).post('/reservations').send({
    spaceId: 1,
    ...futureInterval(),
  });
  const missingSpace = await request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${user}`)
    .send({ spaceId: 999, ...futureInterval() });
  const interval = futureInterval(36);
  const reversed = await request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${user}`)
    .send({ spaceId: 1, startAt: interval.endAt, endAt: interval.startAt });

  expect(invalid.status).toBe(400);
  expect(noToken.status).toBe(401);
  expect(missingSpace.status).toBe(404);
  expect(reversed.status).toBe(400);
});

it('permite reservas contiguas porque sus intervalos no se cruzan', async () => {
  const space = await prisma.space.create({
    data: { code: 'SALA-ADY', name: 'Sala contigua', location: 'Bloque D', capacity: 6 },
  });
  const user = await newUser('contiguous@test.com');
  const first = futureInterval(96);
  const nextStart = first.endAt;
  const nextEnd = new Date(new Date(nextStart).getTime() + 60 * 60 * 1000).toISOString();
  const makeReservation = (startAt: string, endAt: string) => request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${user}`)
    .send({ spaceId: space.id, startAt, endAt });

  expect((await makeReservation(first.startAt, first.endAt)).status).toBe(201);
  expect((await makeReservation(nextStart, nextEnd)).status).toBe(201);
});

it('serializa solicitudes simultáneas para el último intervalo disponible', async () => {
  const space = await prisma.space.create({
    data: { code: 'SALA-02', name: 'Sala 2', location: 'Bloque B', capacity: 10 },
  });
  const tokens = await Promise.all(
    ['a', 'b', 'c', 'd'].map((letter) => newUser(`${letter}@concurrency.test`)),
  );
  const body = { spaceId: space.id, ...futureInterval(48) };
  const responses = await Promise.all(tokens.map((token) => request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${token}`)
    .send(body)));

  expect(responses.filter((response) => response.status === 201)).toHaveLength(1);
  expect(responses.filter((response) => response.status === 409)).toHaveLength(3);
  expect(await prisma.reservation.count({ where: { status: 'CONFIRMED' } })).toBe(1);
});

it('elimina un espacio solo si no conserva reservas', async () => {
  const space = await prisma.space.create({
    data: { code: 'SALA-03', name: 'Sala 3', location: 'Bloque C', capacity: 8 },
  });
  const user = await newUser('owner@test.com');
  const admin = await newAdmin('admin@test.com');
  await request(app)
    .post('/reservations')
    .set('Authorization', `Bearer ${user}`)
    .send({ spaceId: space.id, ...futureInterval(72) });

  const response = await request(app)
    .delete(`/spaces/${space.id}`)
    .set('Authorization', `Bearer ${admin.token}`);

  expect(response.status).toBe(409);
  expect(response.body.error.code).toBe('SPACE_HAS_RESERVATIONS');
});
