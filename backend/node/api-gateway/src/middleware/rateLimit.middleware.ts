import rateLimit from "express-rate-limit";

const WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS || "900000");
const MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || "100");

export const generalLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: MAX_REQUESTS,
  message: {
    error: "Too many requests",
    message: "Please try again later",
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === "/health";
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  message: {
    error: "Too many authentication attempts",
    message: "Please try again in 15 minutes",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// FIXED: More realistic token spend rate limit
export const tokenSpendLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5, // CHANGED from 20 to 5
  message: {
    error: "Too many token transactions",
    message: "Please slow down. Maximum 5 transactions per minute.",
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.user?.accountId || req.ip || "default";
  },
});

// Add separate limiter for high-value transactions
export const highValueSpendLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 10, // 10 high-value spends per 5 minutes
  message: {
    error: "Too many high-value transactions",
    message: "Please wait before making more large transactions",
  },
  skip: (req) => {
    // Only apply to transactions > 50 tokens
    return !req.body?.amount || req.body.amount <= 50;
  },
  keyGenerator: (req) => {
    return req.user?.accountId || req.ip || "default";
  },
});
