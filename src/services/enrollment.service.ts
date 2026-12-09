import { UserRole } from '@prisma/client';
import { AppError } from '../errors/app-error';
import { AuthUser } from '../models/user.model';
import * as enrollmentRepository from '../repositories/enrollment.repository';
import * as studentRepository from '../repositories/student.repository';
import { assertOwner } from './course.service';

async function getStudent(user: AuthUser) {
  if (user.role !== UserRole.STUDENT) {
    throw new AppError(403, 'Solo los estudiantes pueden gestionar matrículas', 'FORBIDDEN');
  }
  const student = await studentRepository.findByUserId(user.id);
  if (!student) throw new AppError(404, 'La cuenta no tiene perfil de estudiante', 'STUDENT_NOT_FOUND');
  return student;
}

export async function enroll(user: AuthUser, courseId: number) {
  const student = await getStudent(user);
  return enrollmentRepository.inTransaction(async (tx) => {
    const course = await enrollmentRepository.lockCourse(tx, courseId);
    if (!course) throw new AppError(404, 'Curso no encontrado', 'COURSE_NOT_FOUND');

    const existing = await enrollmentRepository.findByStudentAndCourse(tx, student.id, courseId);
    if (existing?.status === 'CONFIRMED') {
      throw new AppError(409, 'Ya está matriculado en este curso', 'ALREADY_ENROLLED');
    }

    if (await enrollmentRepository.countConfirmed(tx, courseId) >= course.capacity) {
      throw new AppError(409, 'El curso no tiene cupos disponibles', 'COURSE_FULL');
    }

    return enrollmentRepository.confirm(tx, student.id, courseId);
  });
}

export async function listMine(user: AuthUser) {
  const student = await getStudent(user);
  return enrollmentRepository.findByStudent(student.id);
}

export async function cancelMine(user: AuthUser, enrollmentId: number) {
  const student = await getStudent(user);
  return enrollmentRepository.inTransaction(async (tx) => {
    const enrollment = await enrollmentRepository.findById(tx, enrollmentId);
    if (!enrollment) throw new AppError(404, 'Matrícula no encontrada', 'ENROLLMENT_NOT_FOUND');
    if (enrollment.studentId !== student.id) {
      throw new AppError(403, 'Solo puede cancelar sus propias matrículas', 'NOT_ENROLLMENT_OWNER');
    }

    await enrollmentRepository.lockCourse(tx, enrollment.courseId);
    const current = await enrollmentRepository.findById(tx, enrollmentId);
    if (!current) throw new AppError(404, 'Matrícula no encontrada', 'ENROLLMENT_NOT_FOUND');
    if (current.status === 'CANCELLED') {
      throw new AppError(409, 'La matrícula ya estaba cancelada', 'ALREADY_CANCELLED');
    }
    return enrollmentRepository.cancel(tx, enrollmentId);
  });
}

export async function listByCourse(user: AuthUser, courseId: number) {
  await assertOwner(courseId, user);
  return enrollmentRepository.findByCourse(courseId);
}
