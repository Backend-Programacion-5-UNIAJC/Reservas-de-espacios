import { Prisma, UserRole } from '@prisma/client';
import { AppError } from '../errors/app-error';
import { AuthUser } from '../models/user.model';
import * as courseRepository from '../repositories/course.repository';
import * as instructorRepository from '../repositories/instructor.repository';
import { CourseInput, CourseUpdate, ListCoursesQuery } from '../schemas/course.schema';

function isKnownRequestError(error: unknown, code: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

function formatCourse(course: NonNullable<Awaited<ReturnType<typeof courseRepository.findById>>>) {
  const { _count, ...data } = course;
  return { ...data, enrolled: _count.enrollments };
}

function assertCanManage(user: AuthUser) {
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.INSTRUCTOR) {
    throw new AppError(403, 'Solo un administrador o instructor puede gestionar cursos', 'FORBIDDEN');
  }
}

export async function assertOwner(courseId: number, user: AuthUser) {
  const course = await courseRepository.findById(courseId);
  if (!course) throw new AppError(404, 'Curso no encontrado', 'COURSE_NOT_FOUND');
  if (user.role === UserRole.ADMIN) return { course, instructorId: null };
  if (user.role !== UserRole.INSTRUCTOR) {
    throw new AppError(403, 'Solo el instructor propietario puede realizar esta acción', 'FORBIDDEN');
  }

  const instructor = await instructorRepository.findByUserId(user.id);
  if (!instructor || instructor.id !== course.instructorId) {
    throw new AppError(403, 'Solo el instructor propietario puede realizar esta acción', 'NOT_COURSE_OWNER');
  }
  return { course, instructorId: instructor.id };
}

async function validateInstructor(instructorId: number | null | undefined) {
  if (instructorId == null) return;
  if (!await instructorRepository.findById(instructorId)) {
    throw new AppError(404, 'Instructor no encontrado', 'INSTRUCTOR_NOT_FOUND');
  }
}

export async function listCourses(query: ListCoursesQuery) {
  const [courses, total] = await courseRepository.findPage(query);
  return { courses: courses.map(formatCourse), total };
}

export async function getCourse(id: number) {
  const course = await courseRepository.findById(id);
  if (!course) throw new AppError(404, 'Curso no encontrado', 'COURSE_NOT_FOUND');
  return formatCourse(course);
}

export async function createCourse(input: CourseInput, user: AuthUser) {
  assertCanManage(user);
  let instructorId: number | null = null;
  if (user.role === UserRole.INSTRUCTOR) {
    if (input.instructorId !== undefined) {
      throw new AppError(403, 'Un instructor no puede reasignar cursos', 'FORBIDDEN');
    }
    const instructor = await instructorRepository.findByUserId(user.id);
    if (!instructor) throw new AppError(403, 'No tiene un perfil de instructor', 'INSTRUCTOR_PROFILE_REQUIRED');
    instructorId = instructor.id;
  } else {
    instructorId = input.instructorId ?? null;
    await validateInstructor(instructorId);
  }
  return formatCourse(await courseRepository.create(input, instructorId));
}

export async function updateCourse(id: number, input: CourseUpdate, user: AuthUser) {
  assertCanManage(user);
  const { course, instructorId } = await assertOwner(id, user);
  if (user.role === UserRole.INSTRUCTOR && input.instructorId !== undefined) {
    throw new AppError(403, 'Un instructor no puede reasignar cursos', 'FORBIDDEN');
  }
  if (user.role === UserRole.ADMIN) await validateInstructor(input.instructorId);

  return courseRepository.inTransaction(async (tx) => {
    const current = await courseRepository.lockCourse(tx, id);
    if (!current) throw new AppError(404, 'Curso no encontrado', 'COURSE_NOT_FOUND');
    if (user.role === UserRole.INSTRUCTOR && current.instructorId !== instructorId) {
      throw new AppError(403, 'Solo el instructor propietario puede realizar esta acción', 'NOT_COURSE_OWNER');
    }
    if (input.capacity !== undefined) {
      const enrolled = await courseRepository.countConfirmedEnrollments(tx, id);
      if (input.capacity < enrolled) {
        throw new AppError(409, 'La capacidad no puede ser menor que las matrículas activas', 'CAPACITY_BELOW_ENROLLMENTS');
      }
    }
    const { instructorId: requestedInstructorId, ...courseData } = input;
    const data: CourseUpdate = {
      ...courseData,
      ...(user.role === UserRole.ADMIN && requestedInstructorId !== undefined
        ? { instructorId: requestedInstructorId }
        : {}),
    };
    const updated = await courseRepository.update(tx, course.id, data);
    return formatCourse(updated);
  });
}

export async function deleteCourse(id: number, user: AuthUser) {
  assertCanManage(user);
  const { course, instructorId } = await assertOwner(id, user);
  await courseRepository.inTransaction(async (tx) => {
    const current = await courseRepository.lockCourse(tx, id);
    if (!current) throw new AppError(404, 'Curso no encontrado', 'COURSE_NOT_FOUND');
    if (user.role === UserRole.INSTRUCTOR && current.instructorId !== instructorId) {
      throw new AppError(403, 'Solo el instructor propietario puede realizar esta acción', 'NOT_COURSE_OWNER');
    }
    if (await courseRepository.countEnrollments(tx, id) > 0) {
      throw new AppError(409, 'No se puede eliminar un curso con matrículas registradas', 'COURSE_HAS_ENROLLMENTS');
    }
    await courseRepository.remove(tx, course.id);
  });
}
