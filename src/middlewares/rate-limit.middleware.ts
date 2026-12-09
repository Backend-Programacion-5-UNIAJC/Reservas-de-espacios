import rateLimit from 'express-rate-limit';
import { AppError } from '../errors/app-error';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'Demasiados intentos. Espere 15 minutos', 'TOO_MANY_REQUESTS'));
  },
});
