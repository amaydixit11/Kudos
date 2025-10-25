// src/server.ts
import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import { logInfo, logError } from './utils/logger';
import tokenClient from './grpc/tokenClient';
import feedClient from './grpc/feedClient';

const PORT = parseInt(process.env.PORT || '8080');
const HOST = process.env.HOST || '0.0.0.0';

// Graceful shutdown handler
const gracefulShutdown = (signal: string) => {
  logInfo(`${signal} received, shutting down gracefully`);
  
  // Close gRPC connections
  tokenClient.close();
  feedClient.close();
  
  // Give ongoing requests time to complete
  setTimeout(() => {
    process.exit(0);
  }, 5000);
};

// Start server
const server = app.listen(PORT, HOST, () => {
  logInfo('API Gateway started', {
    port: PORT,
    host: HOST,
    env: process.env.NODE_ENV || 'development',
    node_version: process.version
  });
});

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  logError('Uncaught exception', error);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason, promise) => {
  logError('Unhandled rejection', reason as Error, { promise });
});

export default server;