// Shared types across all Node.js services

// ============================================================================
// AUTH
// ============================================================================

export interface JWTPayload {
  accountId: string;
  phone: string;
  iat?: number;
  exp?: number;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

// ============================================================================
// ACCOUNT
// ============================================================================

export interface AccountResponse {
  account_id: string;
  phone_number: string;
  token_balance: number;
  tokens_earned_lifetime: number;
  tokens_spent_lifetime: number;
  created_at: string;
}

// ============================================================================
// PAGE/PROFILE
// ============================================================================

export interface PageResponse {
  page_id: string;
  username: string;
  display_name: string;
  bio?: string;
  avatar_url?: string;
  followers_count: number;
  posts_count: number;
  total_tokens_earned: number;
  created_at: string;
}

export interface CreatePageRequest {
  username: string;
  display_name: string;
  bio?: string;
  avatar_url?: string;
}

// ============================================================================
// POST
// ============================================================================

export interface PostResponse {
  post_id: string;
  content: string;
  total_tokens_received: number;
  unique_spenders_count: number;
  comments_count: number;
  views_count: number;
  queue_level: number;
  visibility_score: number;
  created_at: string;
  updated_at: string;
  author: {
    page_id: string;
    username: string;
    display_name: string;
    avatar_url?: string;
  };
  has_spent?: boolean; // If current user has spent tokens
  tokens_spent_by_me?: number;
}

export interface CreatePostRequest {
  content: string;
}

export interface UpdatePostRequest {
  content: string;
}

// ============================================================================
// COMMENT
// ============================================================================

export interface CommentResponse {
  comment_id: string;
  content: string;
  total_tokens_received: number;
  unique_spenders_count: number;
  thread_depth: number;
  parent_comment_id?: string;
  was_free: boolean;
  token_cost: number;
  created_at: string;
  author: {
    page_id: string;
    username: string;
    display_name: string;
    avatar_url?: string;
  };
  has_spent?: boolean;
  tokens_spent_by_me?: number;
}

export interface CreateCommentRequest {
  content: string;
  parent_comment_id?: string;
}

// ============================================================================
// TOKEN TRANSACTIONS
// ============================================================================

export interface TokenSpendRequest {
  target_type: 'post' | 'comment';
  target_id: string;
  amount: number; // Tokens to spend
}

export interface TokenSpendResponse {
  transaction_id: string;
  tokens_spent: number;
  tokens_to_creator: number;
  tokens_to_government: number;
  tokens_burned: number;
  new_balance: number;
  can_unlike_until: string;
}

export interface TokenTransactionResponse {
  transaction_id: string;
  target_type: 'post' | 'comment';
  target_id: string;
  tokens_spent: number;
  tokens_to_creator: number;
  recipient_username?: string;
  created_at: string;
  can_unlike: boolean;
  can_unlike_until?: string;
}

// ============================================================================
// FEED
// ============================================================================

export interface FeedRequest {
  queue_level?: number[]; // [0, 1] for hot feed
  limit?: number;
  offset?: number;
  sort_by?: 'visibility_score' | 'created_at' | 'tokens';
}

export interface FeedResponse {
  posts: PostResponse[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

// ============================================================================
// ERROR RESPONSES
// ============================================================================

export interface ErrorResponse {
  error: string;
  message: string;
  status_code: number;
  details?: any;
}

// ============================================================================
// PAGINATION
// ============================================================================

export interface PaginationParams {
  limit?: number;
  offset?: number;
  cursor?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total?: number;
    limit: number;
    offset?: number;
    cursor?: string;
    has_more: boolean;
  };
}