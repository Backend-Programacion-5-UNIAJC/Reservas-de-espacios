import { NextFunction, Request, Response } from 'express';
import { ZodType } from 'zod';
import { AppError } from '../errors/app-error';

type Source = 'body' | 'params' | 'query';

export function validate(schema: ZodType, source: Source = 'body') {
  return (req: Request, res: Response, next: NextFunction) => {
    const value = source === 'body' ? req.body : source === 'params' ? req.params : req.query;
    const result = schema.safeParse(value ?? {});

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        campo: issue.path.join('.'),
        mensaje: issue.message,
      }));
      next(new AppError(400, 'Datos de entrada inválidos', 'VALIDATION_ERROR', details));
      return;
    }

    if (source === 'body') req.body = result.data;
    else res.locals[source] = result.data;
    next();
  };
}
