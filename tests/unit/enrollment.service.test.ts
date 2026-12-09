import { UserRole } from '@prisma/client';
import * as enrollmentRepository from '../../src/repositories/enrollment.repository';
import * as studentRepository from '../../src/repositories/student.repository';
import { AuthUser } from '../../src/models/user.model';
import { enroll } from '../../src/services/enrollment.service';

jest.mock('../../src/repositories/enrollment.repository');
jest.mock('../../src/repositories/student.repository');

const enrollments = jest.mocked(enrollmentRepository);
const students = jest.mocked(studentRepository);
const user: AuthUser = { id: 1, role: UserRole.STUDENT };

beforeEach(() => {
  jest.resetAllMocks();
  students.findByUserId.mockResolvedValue({
    id: 10,
    name: 'Ana',
    email: 'ana@test.com',
    userId: 1,
  });
  enrollments.inTransaction.mockImplementation((work) => work({} as enrollmentRepository.Transaction));
  enrollments.lockCourse.mockResolvedValue({ id: 5, capacity: 2 });
  enrollments.findByStudentAndCourse.mockResolvedValue(null);
  enrollments.countConfirmed.mockResolvedValue(0);
});

it('permite matricularse cuando hay cupos disponibles', async () => {
  const enrollment = {
    id: 1,
    studentId: 10,
    courseId: 5,
    status: 'CONFIRMED' as const,
    enrolledAt: new Date(),
    course: { id: 5, title: 'Backend' },
  };
  enrollments.confirm.mockResolvedValue(enrollment as Awaited<ReturnType<typeof enrollmentRepository.confirm>>);

  await expect(enroll(user, 5)).resolves.toEqual(enrollment);
  expect(enrollments.confirm).toHaveBeenCalledWith(expect.anything(), 10, 5);
});

it('rechaza matricularse cuando el curso está lleno o ya está matriculado', async () => {
  enrollments.countConfirmed.mockResolvedValue(2);
  await expect(enroll(user, 5)).rejects.toMatchObject({ statusCode: 409, code: 'COURSE_FULL' });

  enrollments.countConfirmed.mockResolvedValue(1);
  enrollments.findByStudentAndCourse.mockResolvedValue({
    id: 1,
    studentId: 10,
    courseId: 5,
    status: 'CONFIRMED',
    enrolledAt: new Date(),
  });
  await expect(enroll(user, 5)).rejects.toMatchObject({ statusCode: 409, code: 'ALREADY_ENROLLED' });
});
