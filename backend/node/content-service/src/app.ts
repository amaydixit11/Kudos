import express from 'express';
import cors from 'cors';
import contentRoutes from './api/routes/content.routes';
import { errorHandler } from './middleware/error.middleware';

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'ok', 
    service: 'content-service',
    timestamp: new Date().toISOString()
  });
});

// Routes
app.use('/api/v1', contentRoutes);

// Global Error Handler
app.use(errorHandler);

export default app;