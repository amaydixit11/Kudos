// src/grpc/tokenClient.ts

import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import path from 'path';
import { 
  TokenSpendRequest, 
  TokenSpendResponse,
  TokenUnlikeRequest,
  TokenUnlikeResponse,
  TokenBalanceRequest,
  TokenBalanceResponse,
  TokenTransactionHistoryRequest,
  TokenTransactionHistoryResponse,
  CommentCostRequest,
  CommentCostResponse,
  ChargeCommentRequest,
  ChargeCommentResponse,
  PostCostRequest,
  PostCostResponse,
  ChargePostRequest,
  ChargePostResponse
} from '../types';
import { logError, logInfo, logWarn, logGrpc } from '../utils/logger';

const PROTO_PATH = path.join(__dirname, '../../proto/token.proto');
const TOKEN_SERVICE_HOST = process.env.TOKEN_SERVICE_HOST || 'localhost:50051';
const TIMEOUT_MS = parseInt(process.env.GRPC_TIMEOUT || '10000');

// Load proto definition
const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const tokenProto = grpc.loadPackageDefinition(packageDefinition).token as any;

class TokenServiceClient {
  private client: any;
  private isConnected: boolean = false;

  constructor() {
    this.client = new tokenProto.TokenService(
      TOKEN_SERVICE_HOST,
      grpc.credentials.createInsecure()
    );
    
    this.checkConnection();
  }

  private checkConnection() {
    const deadline = new Date();
    deadline.setSeconds(deadline.getSeconds() + 5);
    
    this.client.waitForReady(deadline, (error: Error | undefined) => {
      if (error) {
        logGrpc.connectionStatus('TokenService', false, TOKEN_SERVICE_HOST);
        this.isConnected = false;
      } else {
        logGrpc.connectionStatus('TokenService', true, TOKEN_SERVICE_HOST);
        this.isConnected = true;
      }
    });
  }

  async spendTokens(request: TokenSpendRequest): Promise<TokenSpendResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.SpendTokens(request, { deadline }, (error: grpc.ServiceError | null, response: TokenSpendResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'SpendTokens', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'SpendTokens', duration);
          resolve(response);
        }
      });
    });
  }

  async unlikeContent(request: TokenUnlikeRequest): Promise<TokenUnlikeResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.UnlikeContent(request, { deadline }, (error: grpc.ServiceError | null, response: TokenUnlikeResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'UnlikeContent', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'UnlikeContent', duration);
          resolve(response);
        }
      });
    });
  }

  async getBalance(request: TokenBalanceRequest): Promise<TokenBalanceResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetBalance(request, { deadline }, (error: grpc.ServiceError | null, response: TokenBalanceResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'GetBalance', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'GetBalance', duration);
          resolve(response);
        }
      });
    });
  }

  async getTransactionHistory(request: TokenTransactionHistoryRequest): Promise<TokenTransactionHistoryResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetTransactionHistory(request, { deadline }, (error: grpc.ServiceError | null, response: TokenTransactionHistoryResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'GetTransactionHistory', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'GetTransactionHistory', duration);
          resolve(response);
        }
      });
    });
  }

  async getCommentCost(request: CommentCostRequest): Promise<CommentCostResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetCommentCost(request, { deadline }, (error: grpc.ServiceError | null, response: CommentCostResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'GetCommentCost', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'GetCommentCost', duration);
          resolve(response);
        }
      });
    });
  }

  async chargeComment(request: ChargeCommentRequest): Promise<ChargeCommentResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.ChargeComment(request, { deadline }, (error: grpc.ServiceError | null, response: ChargeCommentResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'ChargeComment', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'ChargeComment', duration);
          resolve(response);
        }
      });
    });
  }

  async getPostCost(request: PostCostRequest): Promise<PostCostResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetPostCost(request, { deadline }, (error: grpc.ServiceError | null, response: PostCostResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'GetPostCost', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'GetPostCost', duration);
          resolve(response);
        }
      });
    });
  }

  async chargePost(request: ChargePostRequest): Promise<ChargePostResponse> {
    const startTime = Date.now();
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.ChargePost(request, { deadline }, (error: grpc.ServiceError | null, response: ChargePostResponse) => {
        const duration = Date.now() - startTime;
        if (error) {
          logGrpc.callError('TokenService', 'ChargePost', error, duration);
          reject(this.handleGrpcError(error));
        } else {
          logGrpc.callSuccess('TokenService', 'ChargePost', duration);
          resolve(response);
        }
      });
    });
  }

  private handleGrpcError(error: grpc.ServiceError): Error {
    const errorMap: Record<number, string> = {
      [grpc.status.UNAVAILABLE]: 'Token service is currently unavailable',
      [grpc.status.DEADLINE_EXCEEDED]: 'Request timeout - token service took too long',
      [grpc.status.INVALID_ARGUMENT]: 'Invalid request parameters',
      [grpc.status.NOT_FOUND]: 'Resource not found',
      [grpc.status.ALREADY_EXISTS]: 'Resource already exists',
      [grpc.status.PERMISSION_DENIED]: 'Permission denied',
      [grpc.status.RESOURCE_EXHAUSTED]: 'Rate limit exceeded',
      [grpc.status.FAILED_PRECONDITION]: 'Operation cannot be performed',
      [grpc.status.ABORTED]: 'Operation was aborted',
      [grpc.status.INTERNAL]: 'Internal server error',
    };

    // FIXED: Use the actual error details from the service first, then fall back to generic
    // error.details contains the specific message like "cannot spend tokens on your own content"
    const message = error.details || errorMap[error.code] || error.message || 'Unknown error';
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
            logWarn('Token service health check failed', { error: error.message });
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
    logInfo('Token service client closed');
  }
}

export default new TokenServiceClient();