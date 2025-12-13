// src/types/index.ts

import { Request } from 'express';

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

// gRPC Token Service Types
export interface TokenSpendRequest {
  account_id: string;
  page_id?: string;
  target_type: 'post' | 'comment';
  target_id: string;
  amount: number;
}

export interface TokenSpendResponse {
  success: boolean;
  transaction_id: string;
  tokens_spent: number;
  tokens_to_creator: number;
  tokens_to_government: number;
  tokens_burned: number;
  new_balance: number;
  can_unlike_until: string;
}

export interface TokenUnlikeRequest {
  account_id: string;
  transaction_id: string;
}

export interface TokenUnlikeResponse {
  success: boolean;
  tokens_refunded: number;
  new_balance: number;
}

export interface TokenBalanceRequest {
  account_id: string;
}

export interface TokenBalanceResponse {
  account_id: string;
  token_balance: number;
  tokens_earned_lifetime: number;
  tokens_spent_lifetime: number;
}

export interface TokenTransactionHistoryRequest {
  account_id: string;
  limit: number;
  offset: number;
}

export interface TokenTransaction {
  transaction_id: string;
  spender_account_id: string;
  target_type: string;
  target_id: string;
  tokens_spent: number;
  tokens_to_creator: number;
  tokens_to_government: number;
  tokens_burned: number;
  recipient_account_id?: string;
  can_unlike_until: string;
  unliked_at?: string;
  created_at: string;
}

export interface TokenTransactionHistoryResponse {
  transactions: TokenTransaction[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface CommentCostRequest {
  account_id: string;
}

export interface CommentCostResponse {
  is_free: boolean;
  cost: number;
  free_remaining: number;
  has_sufficient_balance: boolean;
  current_balance: number;
}

export interface ChargeCommentRequest {
  account_id: string;
}

export interface ChargeCommentResponse {
  success: boolean;
  was_free: boolean;
  message: string;
}

export interface PostCostRequest {
  account_id: string;
}

export interface PostCostResponse {
  is_free: boolean;
  cost: number;
  free_remaining: number;
  has_sufficient_balance: boolean;
  current_balance: number;
}

export interface ChargePostRequest {
  account_id: string;
}

export interface ChargePostResponse {
  success: boolean;
  was_free: boolean;
  message: string;
}
export interface FeedRequest {
  account_id?: string;
  queue_levels?: number[];
  limit: number;
  offset: number;
  sort_by?: 'visibility_score' | 'created_at' | 'tokens';
}

export interface FeedPost {
  post_id: string;
  page_id: string;
  username: string;
  display_name: string;
  avatar_url?: string;
  content: string;
  total_tokens_received: number;
  unique_spenders_count: number;
  comments_count: number;
  views_count: string;
  queue_level: number;
  visibility_score: number;
  engagement_velocity: number;
  created_at: string;
  updated_at: string;
  has_spent?: boolean;
  tokens_spent_by_me?: number;
}

export interface FeedResponse {
  posts: FeedPost[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
  queue_distribution?: {
    queue_0: number;
    queue_1: number;
    queue_2: number;
  };
}

export interface PersonalizedFeedRequest {
  account_id: string;
  limit: number;
  offset: number;
  preferences?: {
    min_tokens?: number;
    max_queue_level?: number;
  };
}

export interface TrendingPostsRequest {
  time_window: 'hour' | 'day' | 'week';
  limit: number;
}

// Error Response
export interface ErrorResponse {
  error: string;
  message: string;
  status_code?: number;
  details?: any;
}