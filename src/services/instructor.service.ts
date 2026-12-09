import bcrypt from 'bcryptjs';
import { Prisma, UserRole } from '@prisma/client';
import { AppError } from '../errors/app-error';
import { AuthUser } from '../models/user.model';
import * as instructorRepository from '../repositories/instructor.repository';
import { InstructorInput, InstructorUpdate, ListInstructorsQuery } from '../schemas/instructor.schema';

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function assertAdmin(user: AuthUser) {
  if (user.role !== UserRole.ADMIN) {
    throw new AppError(403, 'Solo un administrador puede gestionar instructores', 'FORBIDDEN');
  }
}

export async function listInstructors(query: ListInstructorsQuery, user: AuthUser) {
  assertAdmin(user);
  const [instructors, total] = await instructorRepository.findPage(query);
  return { instructors, total };
}

export async function createInstructor(input: InstructorInput, user: AuthUser) {
  assertAdmin(user);
  try {
    const password = await bcrypt.hash(input.password, 10);
    const { password: _password, ...instructorInput } = input;
    return await instructorRepository.create(instructorInput, password);
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError(409, 'El correo ya está registrado', 'EMAIL_TAKEN');
    }
    throw error;
  }
}

export async function updateInstructor(id: number, input: InstructorUpdate, user: AuthUser) {
  assertAdmin(user);
  const instructor = await instructorRepository.findById(id);
  if (!instructor) throw new AppError(404, 'Instructor no encontrado', 'INSTRUCTOR_NOT_FOUND');

  try {
    return await instructorRepository.update(id, instructor.userId, input);
  } catch (error) {
    if (isUniqueConflict(error)) {
      throw new AppError(409, 'El correo ya está registrado', 'EMAIL_TAKEN');
    }
    throw error;
  }
}

export async function deleteInstructor(id: number, user: AuthUser) {
  assertAdmin(user);
  await instructorRepository.inTransaction(async (tx) => {
    const instructor = await instructorRepository.lockInstructor(tx, id);
    if (!instructor) throw new AppError(404, 'Instructor no encontrado', 'INSTRUCTOR_NOT_FOUND');
    if (await instructorRepository.countCourses(tx, id) > 0) {
      throw new AppError(409, 'No se puede eliminar un instructor con cursos asignados', 'INSTRUCTOR_HAS_COURSES');
    }
    if (await instructorRepository.countReservations(tx, instructor.userId) > 0) {
      throw new AppError(409, 'No se puede eliminar un instructor con reservas registradas', 'INSTRUCTOR_HAS_RESERVATIONS');
    }
    if (await instructorRepository.countStudentEnrollments(tx, instructor.userId) > 0) {
      throw new AppError(409, 'No se puede eliminar un instructor con matrículas registradas', 'INSTRUCTOR_HAS_ENROLLMENTS');
    }
    await instructorRepository.removeUser(tx, instructor.userId);
  });
}
