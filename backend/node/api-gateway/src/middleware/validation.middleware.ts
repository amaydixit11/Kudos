// src/middleware/validation.middleware.ts

import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';
import { logWarn } from '../utils/logger';

export const validateBody = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body);
      next();
    } catch (error: any) {
      logWarn('Validation failed', { path: req.path, errors: error.errors });
      return res.status(400).json({
        error: 'Validation error',
        message: 'Invalid request data',
        details: error.errors?.map((e: any) => ({
          field: e.path.join('.'),
          message: e.message
        }))
      });
    }
  };
};

export const validateQuery = (schema: ZodSchema) => {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.query);
      next();
    } catch (error: any) {
      logWarn('Query validation failed', { path: req.path, errors: error.errors });
      return res.status(400).json({
        error: 'Validation error',
        message: 'Invalid query parameters',
        details: error.errors?.map((e: any) => ({
          field: e.path.join('.'),
          message: e.message
        }))
      });
    }
  };
};

