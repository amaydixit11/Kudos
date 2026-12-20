// src/types/index.ts
// ============================================================================
// USER & AUTHENTICATION
// ============================================================================

export interface User {
  account_id: string;
  phone_number: string;
  token_balance: number;
  tokens_earned_lifetime: number;
  tokens_spent_lifetime: number;
  posts_created_count: number;
  comments_created_count: number;
  last_active_at: string;
  created_at: string;
}

export interface Page {
  page_id: string;
  username: string;
  display_name: string;
  bio?: string;
  avatar_url?: string | null;
  followers_count: number;
  posts_count: number;
  total_tokens_earned: number;
  posts_created_count?: number;
  comments_created_count?: number;
  token_balance?: number;
  tokens_earned_lifetime?: number;
  tokens_spent_lifetime?: number;
  member_since?: string;
  created_at: string;
  is_own_profile?: boolean;
}

// ============================================================================
// POSTS
// ============================================================================

export interface Post {
  post_id: string;
  content: string;
  total_tokens_received: number;
  unique_spenders_count: number;
  comments_count: number;
  views_count: number;
  queue_level: number;
  visibility_score: number;
  engagement_velocity: number;
  is_edited: boolean;
  edited_at: string | null;
  created_at: string;
  updated_at: string;
  author: {
    page_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
  has_spent?: boolean;
  tokens_spent_by_me?: number;
}

// ============================================================================
// COMMENTS
// ============================================================================

export interface Comment {
  comment_id: string;
  post_id: string;
  parent_comment_id: string | null;
  content: string;
  total_tokens_received: number;
  unique_spenders_count: number;
  thread_depth: number;
  was_free: boolean;
  token_cost: number;
  created_at: string;
  updated_at: string;
  author: {
    page_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
  has_spent?: boolean;
  tokens_spent_by_me?: number;
  replies?: Comment[];
}

// ============================================================================
// TOKENS
// ============================================================================

export interface TokenTransaction {
  transaction_id: string;
  spender_account_id: string;
  target_type: "post" | "comment";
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

export interface TokenBalance {
  account_id: string;
  token_balance: number;
  tokens_earned_lifetime: number;
  tokens_spent_lifetime: number;
}

// ============================================================================
// PAGINATION
// ============================================================================

export interface Pagination {
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

// ============================================================================
// API RESPONSES
// ============================================================================

export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  success?: boolean;
}

export interface ApiError {
  error: string;
  message: string;
  code?: string;
  details?: any;
  timestamp?: string;
  path?: string;
}

// ============================================================================
// FORM DATA
// ============================================================================

export interface LoginFormData {
  phone: string;
}

export interface OtpFormData {
  code: string;
}

export interface CreateProfileFormData {
  username: string;
  display_name: string;
  bio?: string;
}

export interface CreatePostFormData {
  content: string;
}

export interface CreateCommentFormData {
  content: string;
  parent_comment_id?: string;
}

export interface SpendTokensFormData {
  target_type: "post" | "comment";
  target_id: string;
  amount: number;
}

// ============================================================================
// FEED
// ============================================================================

export interface FeedPost extends Post {
  queue_distribution?: {
    queue_0: number;
    queue_1: number;
    queue_2: number;
  };
}

export interface FeedResponse {
  posts: FeedPost[];
  pagination: Pagination;
  queue_distribution?: {
    queue_0: number;
    queue_1: number;
    queue_2: number;
  };
}

// ============================================================================
// UI STATE
// ============================================================================

export interface Toast {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  description?: string;
  duration?: number;
}

export interface Modal {
  id: string;
  isOpen: boolean;
}

// ============================================================================
// QUEUE LEVELS
// ============================================================================

export enum QueueLevel {
  HOT = 0,
  WARM = 1,
  COLD = 2,
  FROZEN = 3,
}

export const QUEUE_LABELS: Record<QueueLevel, string> = {
  [QueueLevel.HOT]: "🔥 Hot",
  [QueueLevel.WARM]: "⚡ Warm",
  [QueueLevel.COLD]: "❄️ Cold",
  [QueueLevel.FROZEN]: "🧊 Frozen",
};

// ============================================================================
// VALIDATION
// ============================================================================

export const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;
export const PHONE_REGEX = /^\+[1-9]\d{1,14}$/;

export const CONTENT_LIMITS = {
  POST_MIN: 1,
  POST_MAX: 2000,
  COMMENT_MIN: 1,
  COMMENT_MAX: 1000,
  BIO_MAX: 500,
  DISPLAY_NAME_MAX: 100,
} as const;

// ============================================================================
// TOKEN ECONOMICS
// ============================================================================

export const TOKEN_ECONOMICS = {
  CREATOR_SHARE: 0.6, // 60%
  GOVERNMENT_SHARE: 0.4, // 40%
  BURN_SHARE: 0, // nothing is burned
  UNLIKE_WINDOW_MINUTES: 5,
  COMMENT_COST: 1,
  FREE_COMMENTS_DAILY: 2,
  INITIAL_BALANCE: 100,
} as const;

// ============================================================================
// ROUTES
// ============================================================================

export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  FEED: "/feed",
  PROFILE: "/profile",
  POST: "/post",
  USER: "/user",
  WALLET: "/wallet",
  SETTINGS: "/settings",
  CREATE_PROFILE: "/create-profile",
} as const;