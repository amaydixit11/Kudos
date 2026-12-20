// src/app.ts

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { generalLimiter } from "./middleware/rateLimit.middleware";
import { errorHandler } from "./middleware/error.middleware";
import { requestIdMiddleware } from "./middleware/requestId.middleware";
import tokenRoutes from "./routes/token.routes";
import feedRoutes from "./routes/feed.routes";
import proxyRoutes from "./routes/proxy.routes";
import tokenClient from "./grpc/tokenClient";
import feedClient from "./grpc/feedClient";
import { logError, logInfo } from "./utils/logger";

const app = express();

// ============================================================================
// SECURITY MIDDLEWARE
// ============================================================================

app.use(
  helmet({
    contentSecurityPolicy: false, // Disabled for API
    crossOriginEmbedderPolicy: false,
  })
);

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || "*",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ============================================================================
// REQUEST TRACKING & LOGGING MIDDLEWARE
// ============================================================================

// Add request ID to all requests and log request/response
app.use(requestIdMiddleware);

// ============================================================================
// PARSING MIDDLEWARE
// ============================================================================

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// ============================================================================
// RATE LIMITING
// ============================================================================

// Behind a proxy, req.ip is the proxy's, so every visitor would share one limit
app.set("trust proxy", parseInt(process.env.TRUST_PROXY_HOPS || "0"));
app.use(generalLimiter);

// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get("/health", async (req, res) => {
  try {
    // Check gRPC services
    const [tokenHealthy, feedHealthy] = await Promise.all([
      tokenClient.healthCheck(),
      feedClient.healthCheck(),
    ]);

    const status = tokenHealthy && feedHealthy ? "healthy" : "degraded";
    const httpStatus = tokenHealthy && feedHealthy ? 200 : 503;

    res.status(httpStatus).json({
      status,
      service: "api-gateway",
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        token_service: tokenHealthy ? "up" : "down",
        feed_service: feedHealthy ? "up" : "down",
      },
    });
  } catch (error) {
    logError("Health check failed", error);
    res.status(503).json({
      status: "unhealthy",
      service: "api-gateway",
      error: "Health check failed",
    });
  }
});

// Liveness probe (K8s)
app.get("/healthz", (req, res) => {
  res.status(200).send("OK");
});

// Readiness probe (K8s)
app.get("/ready", async (req, res) => {
  try {
    const [tokenHealthy, feedHealthy] = await Promise.all([
      tokenClient.healthCheck(),
      feedClient.healthCheck(),
    ]);

    if (tokenHealthy && feedHealthy) {
      res.status(200).send("Ready");
    } else {
      res.status(503).send("Not ready");
    }
  } catch (error) {
    res.status(503).send("Not ready");
  }
});

// ============================================================================
// API ROUTES
// ============================================================================

// Token economy routes (gRPC)
app.use("/api/v1/tokens", tokenRoutes);

// Feed routes (gRPC)
app.use("/api/v1/feed", feedRoutes);

// Proxy routes to other HTTP services
app.use("/api/v1", proxyRoutes);

// ============================================================================
// 404 HANDLER
// ============================================================================

app.use("*", (req, res) => {
  res.status(404).json({
    error: "Not Found",
    message: `Route ${req.method} ${req.originalUrl} not found`,
  });
});

// ============================================================================
// ERROR HANDLER
// ============================================================================

app.use(errorHandler);

export default app;