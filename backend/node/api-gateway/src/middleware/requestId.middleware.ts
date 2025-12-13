// src/middleware/requestId.middleware.ts
// Adds request ID to every request for tracing

import { Request, Response, NextFunction } from 'express';
import { generateRequestId, logHttp } from '../utils/logger';

declare global {
  namespace Express {
    interface Request {
      requestId?: string;
      startTime?: number;
    }
  }
}

export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
  // Use existing request ID from header or generate new one
  req.requestId = req.headers['x-request-id'] as string || generateRequestId();
  req.startTime = Date.now();
  
  // Add request ID to response headers for client-side debugging
  res.setHeader('X-Request-ID', req.requestId);
  
  // Log request start
  logHttp.request(req.method, req.path, req.requestId, req.user?.accountId);
  
  // Log response on finish
  res.on('finish', () => {
    const duration = Date.now() - (req.startTime || Date.now());
    logHttp.response(req.method, req.path, res.statusCode, duration, req.requestId!);
  });
  
  next();
};
