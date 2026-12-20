// src/utils/logger.ts - Enhanced logging for better observability

import winston from 'winston';

const logLevel = process.env.LOG_LEVEL || 'info';

// ============================================================================
// ERROR DEDUPLICATION - Prevent log spam for repeated errors
// ============================================================================

interface ErrorEntry {
  count: number;
  lastLogged: number;
  firstSeen: number;
}

const errorCache = new Map<string, ErrorEntry>();
const ERROR_DEDUP_WINDOW_MS = 30000; // 30 seconds
const MAX_ERROR_CACHE_SIZE = 100;

function getErrorKey(message: string, errorCode?: number): string {
  return `${message}:${errorCode || 'unknown'}`;
}

function shouldLogError(message: string, errorCode?: number): { shouldLog: boolean; count: number } {
  const key = getErrorKey(message, errorCode);
  const now = Date.now();
  const entry = errorCache.get(key);

  if (!entry) {
    // First occurrence
    errorCache.set(key, { count: 1, lastLogged: now, firstSeen: now });
    
    // Cleanup old entries if cache is too large
    if (errorCache.size > MAX_ERROR_CACHE_SIZE) {
      const oldestKey = errorCache.keys().next().value;
      if (oldestKey) errorCache.delete(oldestKey);
    }
    
    return { shouldLog: true, count: 1 };
  }

  entry.count++;

  // If within dedup window, suppress log but update count
  if (now - entry.lastLogged < ERROR_DEDUP_WINDOW_MS) {
    return { shouldLog: false, count: entry.count };
  }

  // Outside window, log with accumulated count
  const count = entry.count;
  entry.count = 0;
  entry.lastLogged = now;
  return { shouldLog: true, count };
}

// ============================================================================
// CUSTOM LOG FORMATS
// ============================================================================

// Clean, readable format for development
const devFormat = winston.format.combine(
  winston.format.colorize({ all: true }),
  winston.format.timestamp({ format: 'HH:mm:ss' }),
  winston.format.printf(({ timestamp, level, message, requestId, service, operation, duration, ...meta }) => {
    let msg = `${timestamp} ${level}`;
    
    // Add request ID if present (makes tracing easy)
    if (requestId) {
      msg += ` [${String(requestId).substring(0, 8)}]`;
    }
    
    // Add service context
    if (service) {
      msg += ` ${service}`;
    }
    
    // Add operation
    if (operation) {
      msg += ` → ${operation}`;
    }
    
    msg += `: ${message}`;
    
    // Add duration for performance tracking
    if (duration) {
      msg += ` (${duration}ms)`;
    }
    
    // Add clean metadata (exclude noisy fields)
    const cleanMeta = { ...meta };
    delete cleanMeta.stack; // Don't show stack in dev by default
    delete cleanMeta.error;
    
    if (Object.keys(cleanMeta).length > 0) {
      msg += ` ${JSON.stringify(cleanMeta)}`;
    }
    
    return msg;
  })
);

// Structured JSON format for production
const prodFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss.SSS' }),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

// ============================================================================
// LOGGER INSTANCE
// ============================================================================

const logger = winston.createLogger({
  level: logLevel,
  format: prodFormat,
  transports: [
    new winston.transports.Console({
      format: process.env.NODE_ENV === 'development' ? devFormat : prodFormat
    }),
    
    // File outputs for production
    ...(process.env.NODE_ENV === 'production' ? [
      new winston.transports.File({ 
        filename: 'logs/error.log', 
        level: 'error',
        maxsize: 5242880, // 5MB
        maxFiles: 5
      }),
      new winston.transports.File({ 
        filename: 'logs/combined.log',
        maxsize: 5242880, // 5MB
        maxFiles: 5
      })
    ] : [])
  ]
});

// ============================================================================
// REQUEST ID GENERATION
// ============================================================================

export function generateRequestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`;
}

// ============================================================================
// HELPER LOGGING FUNCTIONS
// ============================================================================

export interface LogContext {
  requestId?: string;
  service?: string;
  operation?: string;
  duration?: number;
  [key: string]: any;
}

export const logInfo = (message: string, context?: LogContext) => {
  logger.info(message, context);
};

export const logError = (message: string, error?: Error | any, context?: LogContext) => {
  const errorCode = error?.code;
  const { shouldLog, count } = shouldLogError(message, errorCode);
  
  if (!shouldLog) {
    return; // Deduplicated - skip logging
  }
  
  const logData: any = {
    ...context,
    errorCode,
    errorMessage: error?.message || String(error),
  };
  
  // Only include stack trace in development or for non-gRPC errors
  if (process.env.NODE_ENV === 'development' || !isGrpcError(error)) {
    logData.stack = error?.stack?.split('\n').slice(0, 5).join('\n'); // Truncate stack
  }
  
  // Add repeat count if this error happened multiple times
  if (count > 1) {
    logData.repeatCount = count;
    message = `${message} (repeated ${count}x in last 30s)`;
  }
  
  logger.error(message, logData);
};

export const logWarn = (message: string, context?: LogContext) => {
  logger.warn(message, context);
};

export const logDebug = (message: string, context?: LogContext) => {
  logger.debug(message, context);
};

// ============================================================================
// SPECIALIZED LOGGERS
// ============================================================================

// gRPC specific logging
export const logGrpc = {
  callStart: (service: string, method: string, requestId?: string) => {
    logDebug(`gRPC call started`, { service, operation: method, requestId });
  },
  
  callSuccess: (service: string, method: string, duration: number, requestId?: string) => {
    logInfo(`gRPC call completed`, { service, operation: method, duration, requestId });
  },
  
  callError: (service: string, method: string, error: any, duration: number, requestId?: string) => {
    const errorType = getGrpcErrorType(error?.code);
    logError(`gRPC ${errorType}`, error, { 
      service, 
      operation: method, 
      duration, 
      requestId,
      grpcCode: error?.code 
    });
  },
  
  connectionStatus: (service: string, connected: boolean, host: string) => {
    if (connected) {
      logInfo(`Service connected`, { service, host, status: 'up' });
    } else {
      logWarn(`Service disconnected`, { service, host, status: 'down' });
    }
  }
};

// HTTP request logging
export const logHttp = {
  request: (method: string, path: string, requestId: string, userId?: string) => {
    logInfo(`→ ${method} ${path}`, { requestId, userId, operation: 'http_request' });
  },
  
  response: (method: string, path: string, statusCode: number, duration: number, requestId: string) => {
    const level = statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info';
    const message = `← ${method} ${path} ${statusCode}`;
    
    if (level === 'error') {
      logger.error(message, { requestId, duration, statusCode });
    } else if (level === 'warn') {
      logger.warn(message, { requestId, duration, statusCode });
    } else {
      logger.info(message, { requestId, duration, statusCode });
    }
  }
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function isGrpcError(error: any): boolean {
  return error?.code !== undefined && typeof error.code === 'number' && error.code >= 0 && error.code <= 16;
}

function getGrpcErrorType(code: number): string {
  const errorTypes: Record<number, string> = {
    0: 'OK',
    1: 'CANCELLED',
    2: 'UNKNOWN',
    3: 'INVALID_ARGUMENT',
    4: 'DEADLINE_EXCEEDED',
    5: 'NOT_FOUND',
    6: 'ALREADY_EXISTS',
    7: 'PERMISSION_DENIED',
    8: 'RESOURCE_EXHAUSTED',
    9: 'FAILED_PRECONDITION',
    10: 'ABORTED',
    11: 'OUT_OF_RANGE',
    12: 'UNIMPLEMENTED',
    13: 'INTERNAL',
    14: 'UNAVAILABLE',
    15: 'DATA_LOSS',
    16: 'UNAUTHENTICATED'
  };
  return errorTypes[code] || `ERROR_${code}`;
}

// Periodic summary of suppressed errors (for monitoring)
setInterval(() => {
  const now = Date.now();
  const summaries: string[] = [];
  
  errorCache.forEach((entry, key) => {
    if (entry.count > 0 && now - entry.firstSeen > ERROR_DEDUP_WINDOW_MS) {
      summaries.push(`${key}: ${entry.count} occurrences`);
    }
  });
  
  if (summaries.length > 0) {
    logWarn('Suppressed error summary', { errors: summaries });
  }
  
  // Cleanup old entries
  errorCache.forEach((entry, key) => {
    if (now - entry.lastLogged > ERROR_DEDUP_WINDOW_MS * 2) {
      errorCache.delete(key);
    }
  });
}, 60000); // Every minute

export default logger;