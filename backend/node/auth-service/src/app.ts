import express from 'express';
import cors from 'cors';
import authRoutes from './api/routes/auth.routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/v1/auth', authRoutes);

// Health check, used by docker-compose
app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'auth-service' });
});

// Global Error Handler
app.use(errorHandler);

export default app;
