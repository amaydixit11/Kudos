// backend/shared/types/errors.ts - NEW FILE
// Standardized error response format across all services

export interface StandardErrorResponse {
  error: string;        // Error type/category
  message: string;      // Human-readable message
  code?: string;        // Optional error code (e.g., "TOKEN_INSUFFICIENT")
  details?: any;        // Optional extra info
  timestamp?: string;   // When error occurred
  path?: string;        // Request path that caused error
}

// Standard error codes
export enum ErrorCode {
  // Authentication
  AUTH_REQUIRED = 'AUTH_REQUIRED',
  AUTH_INVALID_TOKEN = 'AUTH_INVALID_TOKEN',
  AUTH_TOKEN_EXPIRED = 'AUTH_TOKEN_EXPIRED',
  
  // Authorization
  PERMISSION_DENIED = 'PERMISSION_DENIED',
  RESOURCE_FORBIDDEN = 'RESOURCE_FORBIDDEN',
  
  // Validation
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_INPUT = 'INVALID_INPUT',
  MISSING_REQUIRED_FIELD = 'MISSING_REQUIRED_FIELD',
  
  // Resources
  RESOURCE_NOT_FOUND = 'RESOURCE_NOT_FOUND',
  RESOURCE_ALREADY_EXISTS = 'RESOURCE_ALREADY_EXISTS',
  RESOURCE_CONFLICT = 'RESOURCE_CONFLICT',
  
  // Tokens
  TOKEN_INSUFFICIENT_BALANCE = 'TOKEN_INSUFFICIENT_BALANCE',
  TOKEN_DUPLICATE_SPEND = 'TOKEN_DUPLICATE_SPEND',
  TOKEN_SELF_SPEND = 'TOKEN_SELF_SPEND',
  TOKEN_UNLIKE_EXPIRED = 'TOKEN_UNLIKE_EXPIRED',
  
  // Content
  CONTENT_TOO_LONG = 'CONTENT_TOO_LONG',
  CONTENT_DUPLICATE = 'CONTENT_DUPLICATE',
  CONTENT_PROHIBITED = 'CONTENT_PROHIBITED',
  CONTENT_HAS_TOKENS = 'CONTENT_HAS_TOKENS',
  
  // Profile
  USERNAME_TAKEN = 'USERNAME_TAKEN',
  USERNAME_RESERVED = 'USERNAME_RESERVED',
  USERNAME_INVALID = 'USERNAME_INVALID',
  PROFILE_ALREADY_EXISTS = 'PROFILE_ALREADY_EXISTS',
  
  // Rate Limiting
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  
  // System
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  DATABASE_ERROR = 'DATABASE_ERROR',
  NETWORK_ERROR = 'NETWORK_ERROR',
}

// Helper function to create standardized error response
export function createErrorResponse(
  error: string,
  message: string,
  code?: ErrorCode | string,
  details?: any
): StandardErrorResponse {
  return {
    error,
    message,
    code,
    details,
    timestamp: new Date().toISOString(),
  };
}

// Common error creators
export const CommonErrors = {
  authRequired: () => createErrorResponse(
    'Authentication required',
    'You must be logged in to perform this action',
    ErrorCode.AUTH_REQUIRED
  ),
  
  invalidToken: () => createErrorResponse(
    'Invalid token',
    'Your authentication token is invalid',
    ErrorCode.AUTH_INVALID_TOKEN
  ),
  
  tokenExpired: () => createErrorResponse(
    'Token expired',
    'Your session has expired. Please log in again',
    ErrorCode.AUTH_TOKEN_EXPIRED
  ),
  
  notFound: (resource: string = 'Resource') => createErrorResponse(
    'Not found',
    `${resource} not found`,
    ErrorCode.RESOURCE_NOT_FOUND
  ),
  
  alreadyExists: (resource: string = 'Resource') => createErrorResponse(
    'Already exists',
    `${resource} already exists`,
    ErrorCode.RESOURCE_ALREADY_EXISTS
  ),
  
  insufficientBalance: (have: number, need: number) => createErrorResponse(
    'Insufficient balance',
    `You need ${need} tokens but only have ${have}`,
    ErrorCode.TOKEN_INSUFFICIENT_BALANCE,
    { have, need }
  ),
  
  validationError: (details: any) => createErrorResponse(
    'Validation error',
    'Invalid request data',
    ErrorCode.VALIDATION_ERROR,
    details
  ),
  
  rateLimitExceeded: (retryAfter?: number) => createErrorResponse(
    'Rate limit exceeded',
    'You are making too many requests. Please try again later',
    ErrorCode.RATE_LIMIT_EXCEEDED,
    { retry_after: retryAfter }
  ),
  
  serviceUnavailable: (serviceName?: string) => createErrorResponse(
    'Service unavailable',
    serviceName 
      ? `${serviceName} is temporarily unavailable` 
      : 'Service temporarily unavailable',
    ErrorCode.SERVICE_UNAVAILABLE
  ),
  
  internalError: () => createErrorResponse(
    'Internal server error',
    'An unexpected error occurred. Our team has been notified',
    ErrorCode.INTERNAL_ERROR
  ),
};

// Express middleware helper
export function sendErrorResponse(
  res: any,
  statusCode: number,
  error: StandardErrorResponse
) {
  res.status(statusCode).json({
    ...error,
    path: res.req?.path,
  });
}