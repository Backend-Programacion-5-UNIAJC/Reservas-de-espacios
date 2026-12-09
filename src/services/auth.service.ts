import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AppError } from '../errors/app-error';
import { AuthUser } from '../models/user.model';
import * as userRepository from '../repositories/user.repository';
import { LoginInput, RegisterInput } from '../schemas/auth.schema';

export async function register(input: RegisterInput) {
  const existing = await userRepository.findByEmail(input.email);
  if (existing) throw new AppError(409, 'El correo ya está registrado', 'EMAIL_TAKEN');

  try {
    const password = await bcrypt.hash(input.password, 10);
    const user = await userRepository.createUser(input.name, input.email, password);
    return { id: user.id, name: user.name, email: user.email, role: user.role };
  } catch (error) {
    if (
      typeof error === 'object'
      && error !== null
      && 'code' in error
      && error.code === 'P2002'
    ) {
      throw new AppError(409, 'El correo ya está registrado', 'EMAIL_TAKEN');
    }
    throw error;
  }
}

export async function login(input: LoginInput) {
  const user = await userRepository.findByEmail(input.email);
  const matches = user ? await bcrypt.compare(input.password, user.password) : false;
  if (!user || !matches) {
    throw new AppError(401, 'El correo o la contraseña no son correctos', 'INVALID_CREDENTIALS');
  }

  const token = jwt.sign(
    { role: user.role },
    process.env.JWT_SECRET ?? '',
    { subject: String(user.id), expiresIn: '1h' },
  );
  return { token };
}

export async function getMe(user: AuthUser) {
  const profile = await userRepository.findPublicById(user.id);
  if (!profile) throw new AppError(404, 'Usuario no encontrado', 'USER_NOT_FOUND');
  return profile;
}
