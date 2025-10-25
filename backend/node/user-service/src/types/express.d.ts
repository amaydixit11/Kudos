// Type definitions for Express Request extensions

export interface JWTPayload {
  accountId: string;
  phone: string;
  iat?: number;
  exp?: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: JWTPayload;
    }
  }
}