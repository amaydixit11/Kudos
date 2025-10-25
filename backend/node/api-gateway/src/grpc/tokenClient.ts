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
  ChargeCommentResponse
} from '../types';
import { logError, logInfo, logWarn } from '../utils/logger';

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
        logError('Failed to connect to Token Service', error);
        this.isConnected = false;
      } else {
        logInfo('Connected to Token Service', { host: TOKEN_SERVICE_HOST });
        this.isConnected = true;
      }
    });
  }

  async spendTokens(request: TokenSpendRequest): Promise<TokenSpendResponse> {
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.SpendTokens(request, { deadline }, (error: grpc.ServiceError | null, response: TokenSpendResponse) => {
        if (error) {
          logError('Token spend failed', error, { request });
          reject(this.handleGrpcError(error));
        } else {
          logInfo('Token spend successful', { 
            transaction_id: response.transaction_id,
            amount: request.amount 
          });
          resolve(response);
        }
      });
    });
  }

  async unlikeContent(request: TokenUnlikeRequest): Promise<TokenUnlikeResponse> {
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.UnlikeContent(request, { deadline }, (error: grpc.ServiceError | null, response: TokenUnlikeResponse) => {
        if (error) {
          logError('Unlike failed', error, { request });
          reject(this.handleGrpcError(error));
        } else {
          logInfo('Unlike successful', { 
            transaction_id: request.transaction_id,
            refunded: response.tokens_refunded 
          });
          resolve(response);
        }
      });
    });
  }

  async getBalance(request: TokenBalanceRequest): Promise<TokenBalanceResponse> {
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetBalance(request, { deadline }, (error: grpc.ServiceError | null, response: TokenBalanceResponse) => {
        if (error) {
          logError('Get balance failed', error, { request });
          reject(this.handleGrpcError(error));
        } else {
          resolve(response);
        }
      });
    });
  }

  async getTransactionHistory(request: TokenTransactionHistoryRequest): Promise<TokenTransactionHistoryResponse> {
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetTransactionHistory(request, { deadline }, (error: grpc.ServiceError | null, response: TokenTransactionHistoryResponse) => {
        if (error) {
          logError('Get transaction history failed', error, { request });
          reject(this.handleGrpcError(error));
        } else {
          resolve(response);
        }
      });
    });
  }

  async getCommentCost(request: CommentCostRequest): Promise<CommentCostResponse> {
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.GetCommentCost(request, { deadline }, (error: grpc.ServiceError | null, response: CommentCostResponse) => {
        if (error) {
          logError('Get comment cost failed', error, { request });
          reject(this.handleGrpcError(error));
        } else {
          resolve(response);
        }
      });
    });
  }

  async chargeComment(request: ChargeCommentRequest): Promise<ChargeCommentResponse> {
    return new Promise((resolve, reject) => {
      const deadline = new Date();
      deadline.setMilliseconds(deadline.getMilliseconds() + TIMEOUT_MS);

      this.client.ChargeComment(request, { deadline }, (error: grpc.ServiceError | null, response: ChargeCommentResponse) => {
        if (error) {
          logError('Charge comment failed', error, { request });
          reject(this.handleGrpcError(error));
        } else {
          logInfo('Comment charged', { 
            account_id: request.account_id,
            was_free: response.was_free 
          });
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