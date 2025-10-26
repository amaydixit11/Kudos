// src/lib/api/endpoints/tokens.api.ts
import { api } from "../client";

export interface SpendTokensRequest {
  target_type: "post" | "comment";
  target_id: string;
  amount: number;
}

export interface SpendTokensResponse {
  success: boolean;
  transaction_id: string;
  tokens_spent: number;
  tokens_to_creator: number;
  tokens_to_government: number;
  tokens_burned: number;
  new_balance: number;
  can_unlike_until: string;
}

export interface UnlikeRequest {
  transaction_id: string;
}

export interface UnlikeResponse {
  success: boolean;
  tokens_refunded: number;
  new_balance: number;
}

export interface BalanceResponse {
  account_id: string;
  token_balance: number;
  tokens_earned_lifetime: number;
  tokens_spent_lifetime: number;
}

export interface TransactionHistoryResponse {
  transactions: Transaction[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface Transaction {
  transaction_id: string;
  spender_account_id: string;
  target_type: string;
  target_id: string;
  tokens_spent: number;
  tokens_to_creator: number;
  tokens_to_government: number;
  tokens_burned: number;
  recipient_account_id: string | null;
  can_unlike_until: string;
  unliked_at: string | null;
  created_at: string;
}

export interface CommentCostResponse {
  is_free: boolean;
  cost: number;
  free_remaining: number;
  has_sufficient_balance: boolean;
  current_balance: number;
}

export const tokensApi = {
  spend: (data: SpendTokensRequest) =>
    api.post<SpendTokensResponse>("/tokens/spend", data),

  unlike: (data: UnlikeRequest) =>
    api.post<UnlikeResponse>("/tokens/unlike", data),

  getBalance: () => api.get<BalanceResponse>("/tokens/balance"),

  getTransactions: (params?: { limit?: number; offset?: number }) =>
    api.get<TransactionHistoryResponse>("/tokens/transactions", { params }),

  getCommentCost: () => api.get<CommentCostResponse>("/tokens/comment-cost"),
};
