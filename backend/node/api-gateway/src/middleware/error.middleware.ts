// src/middleware/error.middleware.ts - ENHANCED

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

  // gRPC errors - ENHANCED with user-friendly messages
  if (err.code !== undefined && typeof err.code === 'number') {
    const userFriendlyError = getUserFriendlyGrpcError(err);
    const httpStatus = getHttpStatusFromGrpcCode(err.code);
    
    // Use the actual error details from the service if available
    // This provides specific messages like "cannot spend tokens on your own content"
    const message = err.details || userFriendlyError.description;
    
    return res.status(httpStatus).json({
      error: userFriendlyError.title,
      message: message,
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
      message: 'Unable to connect to required service. Please try again later.'
    });
  }

  // Timeout errors
  if (err.code === 'ETIMEDOUT' || err.code === 'ESOCKETTIMEDOUT') {
    return res.status(504).json({
      error: 'Gateway timeout',
      message: 'Request took too long to process. Please try again.'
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

// User-friendly gRPC error messages
function getUserFriendlyGrpcError(err: any): { title: string; description: string } {
  const errorMap: Record<number, { title: string; description: string }> = {
    1: { // CANCELLED
      title: 'Request Cancelled',
      description: 'The request was cancelled. Please try again.'
    },
    2: { // UNKNOWN
      title: 'Unknown Error',
      description: 'An unexpected error occurred. Please try again.'
    },
    3: { // INVALID_ARGUMENT
      title: 'Invalid Request',
      description: 'The request contains invalid data. Please check your input.'
    },
    4: { // DEADLINE_EXCEEDED
      title: 'Request Timeout',
      description: 'The request took too long to complete. Please try again.'
    },
    5: { // NOT_FOUND
      title: 'Not Found',
      description: 'The requested resource was not found.'
    },
    6: { // ALREADY_EXISTS
      title: 'Already Exists',
      description: 'This resource already exists.'
    },
    7: { // PERMISSION_DENIED
      title: 'Permission Denied',
      description: 'You do not have permission to perform this action.'
    },
    8: { // RESOURCE_EXHAUSTED
      title: 'Rate Limit Exceeded',
      description: 'You are making too many requests. Please slow down and try again later.'
    },
    9: { // FAILED_PRECONDITION
      title: 'Operation Not Allowed',
      description: 'This operation cannot be performed in the current state.'
    },
    10: { // ABORTED
      title: 'Operation Aborted',
      description: 'The operation was aborted. Please try again.'
    },
    11: { // OUT_OF_RANGE
      title: 'Out of Range',
      description: 'The requested value is out of range.'
    },
    12: { // UNIMPLEMENTED
      title: 'Not Implemented',
      description: 'This feature is not yet implemented.'
    },
    13: { // INTERNAL
      title: 'Internal Error',
      description: 'An internal server error occurred. Our team has been notified.'
    },
    14: { // UNAVAILABLE
      title: 'Service Unavailable',
      description: 'The service is temporarily unavailable. Please try again in a moment.'
    },
    15: { // DATA_LOSS
      title: 'Data Loss',
      description: 'Critical error: Data loss detected. Please contact support.'
    },
    16: { // UNAUTHENTICATED
      title: 'Authentication Required',
      description: 'You must be logged in to perform this action.'
    },
  };

  return errorMap[err.code] || {
    title: 'Service Error',
    description: err.message || 'An error occurred processing your request.'
  };
}

// Map gRPC status codes to HTTP status codes
function getHttpStatusFromGrpcCode(grpcCode: number): number {
  const statusMap: Record<number, number> = {
    1: 499,  // CANCELLED
    2: 500,  // UNKNOWN
    3: 400,  // INVALID_ARGUMENT
    4: 504,  // DEADLINE_EXCEEDED
    5: 404,  // NOT_FOUND
    6: 409,  // ALREADY_EXISTS
    7: 403,  // PERMISSION_DENIED
    8: 429,  // RESOURCE_EXHAUSTED
    9: 412,  // FAILED_PRECONDITION
    10: 409, // ABORTED
    11: 400, // OUT_OF_RANGE
    12: 501, // UNIMPLEMENTED
    13: 500, // INTERNAL
    14: 503, // UNAVAILABLE
    15: 500, // DATA_LOSS
    16: 401, // UNAUTHENTICATED
  };

  return statusMap[grpcCode] || 500;
}