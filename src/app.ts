import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import authRoutes from './routes/auth.routes';
import courseRoutes from './routes/course.routes';
import enrollmentRoutes from './routes/enrollment.routes';
import instructorRoutes from './routes/instructor.routes';
import spaceRoutes from './routes/space.routes';
import reservationRoutes from './routes/reservation.routes';
import { errorMiddleware, notFoundMiddleware } from './middlewares/error.middleware';
import { allowedOrigins } from './lib/origins';
import { swaggerSpec } from './docs/swagger';

export const app = express();

if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: allowedOrigins(), exposedHeaders: ['X-Total-Count'] }));
app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => res.status(200).json({ status: 'ok' }));
app.use('/auth', authRoutes);
app.use('/courses', courseRoutes);
app.use('/enrollments', enrollmentRoutes);
app.use('/instructors', instructorRoutes);
app.use('/spaces', spaceRoutes);
app.use('/reservations', reservationRoutes);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
app.get('/api-docs.json', (_req, res) => res.json(swaggerSpec));

app.use(notFoundMiddleware);
app.use(errorMiddleware);
