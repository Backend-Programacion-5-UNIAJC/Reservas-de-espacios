import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { AppError } from '../errors/app-error';

function isRole(value: unknown): value is UserRole {
  return Object.values(UserRole).some((role) => role === value);
}

export function requireAuth(_req: Request, res: Response, next: NextFunction) {
  const authorization = _req.header('authorization');
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) {
    next(new AppError(401, 'Debe iniciar sesión', 'TOKEN_MISSING'));
    return;
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET ?? '');
    if (
      typeof payload === 'string'
      || typeof (payload as JwtPayload).sub !== 'string'
      || !isRole((payload as JwtPayload).role)
    ) {
      throw new Error('Invalid token payload');
    }

    res.locals.user = {
      id: Number((payload as JwtPayload).sub),
      role: (payload as JwtPayload).role,
    };
    if (!Number.isSafeInteger(res.locals.user.id) || res.locals.user.id < 1) {
      throw new Error('Invalid token subject');
    }
    next();
  } catch {
    next(new AppError(401, 'El token no es válido o ha expirado', 'TOKEN_INVALID'));
  }
}

export function requireRole(...roles: UserRole[]) {
  return (_req: Request, res: Response, next: NextFunction) => {
    if (!roles.includes(res.locals.user?.role)) {
      next(new AppError(403, 'No tiene permiso para esta acción', 'FORBIDDEN'));
      return;
    }
    next();
  };
}
