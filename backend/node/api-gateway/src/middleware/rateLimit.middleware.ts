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
    return req.path === "/health";
  },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    error: "Too many authentication attempts",
    message: "Please try again in 15 minutes",
  },
  standardHeaders: true,
  legacyHeaders: false,
});

export const tokenSpendLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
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

export const highValueSpendLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  message: {
    error: "Too many high-value transactions",
    message: "Please wait before making more large transactions",
  },
  skip: (req) => {
    return !req.body?.amount || req.body.amount <= 50;
  },
  keyGenerator: (req) => {
    return req.user?.accountId || req.ip || "default";
  },
});
