import { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/app-error';

export function notFoundMiddleware(_req: Request, _res: Response, next: NextFunction) {
  next(new AppError(404, 'La ruta solicitada no existe', 'ROUTE_NOT_FOUND'));
}

export const errorMiddleware: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({
      error: { code: error.code, message: error.message, details: error.details },
    });
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'El cuerpo JSON no es válido', details: [] },
    });
    return;
  }

  console.error(error);
  const production = process.env.NODE_ENV === 'production';
  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: production ? 'Error interno del servidor' : 'Ocurrió un error inesperado',
      details: [],
    },
  });
};
