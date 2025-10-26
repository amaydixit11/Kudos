// src/lib/api/endpoints/posts.api.ts
import { api } from "../client";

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

export interface CreatePostRequest {
  content: string;
}

export interface UpdatePostRequest {
  content: string;
}

export interface PostsListResponse {
  posts: Post[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

export const postsApi = {
  create: (data: CreatePostRequest) => api.post<Post>("/posts", data),

  getById: (postId: string) => api.get<Post>(`/posts/${postId}`),

  update: (postId: string, data: UpdatePostRequest) =>
    api.patch<Post>(`/posts/${postId}`, data),

  delete: (postId: string) => api.delete(`/posts/${postId}`),

  list: (params?: { limit?: number; offset?: number; sort_by?: string }) =>
    api.get<PostsListResponse>("/posts", { params }),

  getUserPosts: (
    username: string,
    params?: { limit?: number; offset?: number }
  ) => api.get<PostsListResponse>(`/users/${username}/posts`, { params }),
};
