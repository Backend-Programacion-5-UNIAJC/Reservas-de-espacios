import { UserRole } from '@prisma/client';
import * as reservationRepository from '../../src/repositories/reservation.repository';
import { AuthUser } from '../../src/models/user.model';
import { createReservation } from '../../src/services/reservation.service';

jest.mock('../../src/repositories/reservation.repository');

const reservations = jest.mocked(reservationRepository);
const user: AuthUser = { id: 1, role: UserRole.USER };

beforeEach(() => {
  jest.resetAllMocks();
  reservations.inTransaction.mockImplementation((work) => work({} as reservationRepository.Transaction));
  reservations.lockSpace.mockResolvedValue({ id: 3, isActive: true });
  reservations.findOverlap.mockResolvedValue(null);
});

it('crea una reserva disponible dentro de la transacción', async () => {
  const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const endAt = new Date(startAt.getTime() + 60 * 60 * 1000);
  const created = { id: 10, userId: user.id, spaceId: 3, startAt, endAt, status: 'CONFIRMED' as const };
  reservations.create.mockResolvedValue(created as Awaited<ReturnType<typeof reservationRepository.create>>);

  await expect(createReservation(user, { spaceId: 3, startAt, endAt })).resolves.toEqual(created);
  expect(reservations.create).toHaveBeenCalledWith(expect.anything(), {
    userId: user.id, spaceId: 3, startAt, endAt,
  });
});

it('rechaza un horario ocupado sin insertar una reserva', async () => {
  const startAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const endAt = new Date(startAt.getTime() + 60 * 60 * 1000);
  reservations.findOverlap.mockResolvedValue({ id: 4 });

  await expect(createReservation(user, { spaceId: 3, startAt, endAt }))
    .rejects.toMatchObject({ statusCode: 409, code: 'TIME_SLOT_UNAVAILABLE' });
  expect(reservations.create).not.toHaveBeenCalled();
});

it('rechaza una reserva que inicia en el pasado', async () => {
  const startAt = new Date(Date.now() - 60_000);
  const endAt = new Date(Date.now() + 60_000);

  await expect(createReservation(user, { spaceId: 3, startAt, endAt }))
    .rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
  expect(reservations.inTransaction).not.toHaveBeenCalled();
});
