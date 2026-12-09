import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { UserRole } from '@prisma/client';
import { prisma } from '../src/lib/prisma';

async function seedUser(name: string, email: string, role: UserRole, plainPassword: string) {
  const password = await bcrypt.hash(plainPassword, 10);
  const user = await prisma.user.upsert({
    where: { email },
    update: { name, role, password },
    create: { name, email, password, role },
  });
  if (role === UserRole.INSTRUCTOR) {
    await prisma.instructor.upsert({
      where: { userId: user.id },
      update: { name, email },
      create: { name, email, userId: user.id },
    });
  }
  if (role === UserRole.STUDENT) {
    await prisma.student.upsert({
      where: { userId: user.id },
      update: { name, email },
      create: { name, email, userId: user.id },
    });
  }
  return user;
}

async function main() {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminEmail || !adminPassword) {
    throw new Error('Configure ADMIN_EMAIL y ADMIN_PASSWORD en .env antes de ejecutar el seed');
  }

  const demoPassword = 'ReservasDemo123!';
  await seedUser('Usuario Demo', 'usuario@reservas.test', UserRole.USER, demoPassword);
  await seedUser('Estudiante Demo', 'estudiante@reservas.test', UserRole.STUDENT, demoPassword);
  await seedUser('Instructor Demo', 'instructor@reservas.test', UserRole.INSTRUCTOR, demoPassword);
  await seedUser('Administrador', adminEmail, UserRole.ADMIN, adminPassword);

  const spaces = [
    { code: 'AULA-101', name: 'Aula 101', location: 'Bloque A', capacity: 30 },
    { code: 'SALA-REUNIONES-1', name: 'Sala de reuniones 1', location: 'Bloque B', capacity: 12 },
    { code: 'LAB-02', name: 'Laboratorio 02', location: 'Bloque C', capacity: 24 },
  ];

  for (const data of spaces) {
    await prisma.space.upsert({
      where: { code: data.code },
      update: data,
      create: data,
    });
  }

  console.log(`Seed listo: usuarios demo por rol, ${adminEmail}, tres espacios`);
}

main()
  .catch((error: unknown) => {
    console.error('Falló el seed de la base de datos:', error);
    process.exitCode = 1;
  })
  .finally(async () => prisma.$disconnect());
