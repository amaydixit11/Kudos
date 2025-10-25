// src/middleware/error.middleware.ts

import { Request, Response, NextFunction } from 'express';
import { logError } from '../utils/logger';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  logError('Unhandled error', err, {
    path: req.path,
    method: req.method,
    body: req.body,
    query: req.query
  });

  // gRPC errors
  if (err.code !== undefined && typeof err.code === 'number') {
    const statusMap: Record<number, number> = {
      1: 499, // CANCELLED
      2: 500, // UNKNOWN
      3: 400, // INVALID_ARGUMENT
      4: 504, // DEADLINE_EXCEEDED
      5: 404, // NOT_FOUND
      6: 409, // ALREADY_EXISTS
      7: 403, // PERMISSION_DENIED
      8: 429, // RESOURCE_EXHAUSTED
      9: 412, // FAILED_PRECONDITION
      10: 409, // ABORTED
      11: 400, // OUT_OF_RANGE
      12: 501, // UNIMPLEMENTED
      13: 500, // INTERNAL
      14: 503, // UNAVAILABLE
      15: 500, // DATA_LOSS
      16: 401, // UNAUTHENTICATED
    };

    const httpStatus = statusMap[err.code] || 500;
    return res.status(httpStatus).json({
      error: err.message || 'Service error',
      message: err.details || 'An error occurred processing your request',
      service_error: true
    });
  }

  // Axios errors (from HTTP service calls)
  if (err.response) {
    return res.status(err.response.status || 500).json(
      err.response.data || {
        error: 'Service error',
        message: 'An error occurred in a downstream service'
      }
    );
  }

  // Network errors
  if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
    return res.status(503).json({
      error: 'Service unavailable',
      message: 'Unable to connect to required service'
    });
  }

  // Timeout errors
  if (err.code === 'ETIMEDOUT' || err.code === 'ESOCKETTIMEDOUT') {
    return res.status(504).json({
      error: 'Gateway timeout',
      message: 'Request took too long to process'
    });
  }

  // Default error
  res.status(err.statusCode || 500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' 
      ? err.message 
      : 'An unexpected error occurred'
  });
};