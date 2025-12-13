// src/grpc/feedClient.ts

import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import {
  FeedRequest,
  FeedResponse,
  PersonalizedFeedRequest,
  TrendingPostsRequest
} from '../types';
import { logError, logInfo, logWarn, logGrpc } from '../utils/logger';

const PROTO_PATH = path.join(__dirname, '../../proto/feed.proto');
const FEED_SERVICE_HOST = process.env.FEED_SERVICE_HOST || 'localhost:50052';
const TIMEOUT_MS = parseInt(process.env.GRPC_TIMEOUT || '10000');

// Load proto definition
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const feedProto = grpc.loadPackageDefinition(packageDefinition).feed as any;

class FeedServiceClient {
  private client: any;
  private isConnected: boolean = false;

  constructor() {
    this.client = new feedProto.FeedService(
      FEED_SERVICE_HOST,
      grpc.credentials.createInsecure()
    );
    
    this.checkConnection();
  }

  private checkConnection() {
    const deadline = new Date();
    deadline.setSeconds(deadline.getSeconds() + 5);
    
    this.client.waitForReady(deadline, (error: Error | undefined) => {
      if (error) {
        logGrpc.connectionStatus('FeedService', false, FEED_SERVICE_HOST);
        this.isConnected = false;
      } else {
        logGrpc.connectionStatus('FeedService', true, FEED_SERVICE_HOST);
        this.isConnected = true;
      }
    });
  }

  async getGlobalFeed(request: FeedRequest): Promise<FeedResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetGlobalFeed(request, { deadline }, (error: grpc.ServiceError | null, response: FeedResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('FeedService', 'GetGlobalFeed', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('FeedService', 'GetGlobalFeed', duration);
          resolve(response);
        }
      });
    });
  }

  async getPersonalizedFeed(request: PersonalizedFeedRequest): Promise<FeedResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetPersonalizedFeed(request, { deadline }, (error: grpc.ServiceError | null, response: FeedResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('FeedService', 'GetPersonalizedFeed', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('FeedService', 'GetPersonalizedFeed', duration);
          resolve(response);
        }
      });
    });
  }

  async getTrendingPosts(request: TrendingPostsRequest): Promise<FeedResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetTrendingPosts(request, { deadline }, (error: grpc.ServiceError | null, response: FeedResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('FeedService', 'GetTrendingPosts', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('FeedService', 'GetTrendingPosts', duration);
          resolve(response);
        }
      });
    });
  }

  private handleGrpcError(error: grpc.ServiceError): Error {
    const errorMap: Record<number, string> = {
      [grpc.status.UNAVAILABLE]: 'Feed service is currently unavailable',
      [grpc.status.DEADLINE_EXCEEDED]: 'Request timeout - feed service took too long',
      [grpc.status.INVALID_ARGUMENT]: 'Invalid request parameters',
      [grpc.status.NOT_FOUND]: 'Feed not found',
      [grpc.status.RESOURCE_EXHAUSTED]: 'Rate limit exceeded',
      [grpc.status.INTERNAL]: 'Internal server error',
    };

    const message = errorMap[error.code] || error.message || 'Unknown error';
    const customError = new Error(message) as any;
    customError.code = error.code;
    customError.details = error.details;
    customError.metadata = error.metadata;
    
    return customError;
  }

  async healthCheck(): Promise<boolean> {
    try {
      const deadline = new Date();
      deadline.setSeconds(deadline.getSeconds() + 2);
      
      return new Promise((resolve) => {
        this.client.waitForReady(deadline, (error: Error | undefined) => {
          if (error) {
            logWarn('Feed service health check failed', { error: error.message });
            resolve(false);
          } else {
            resolve(true);
          }
        });
      });
    } catch (error) {
      return false;
    }
  }

  close() {
    this.client.close();
    logInfo('Feed service client closed');
  }
}

export default new FeedServiceClient();