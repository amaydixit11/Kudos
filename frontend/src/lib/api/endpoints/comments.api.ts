// src/lib/api/endpoints/comments.api.ts
import { api } from "../client";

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

export interface CommentsListResponse {
  comments: Comment[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

export interface CreateCommentRequest {
  content: string;
  parent_comment_id?: string;
}

export const commentsApi = {
  create: (postId: string, data: CreateCommentRequest) =>
    api.post<Comment>(`/posts/${postId}/comments`, data),

  getByPost: (postId: string, params?: { limit?: number; offset?: number }) =>
    api.get<CommentsListResponse>(`/posts/${postId}/comments`, { params }),

  getById: (commentId: string) => api.get<Comment>(`/comments/${commentId}`),

  delete: (commentId: string) => api.delete(`/comments/${commentId}`),
};