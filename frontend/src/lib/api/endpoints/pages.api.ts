// src/lib/api/endpoints/pages.api.ts
import { api } from "../client";

export interface Page {
  page_id: string;
  username: string;
  display_name: string;
  bio?: string;
  avatar_url?: string;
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

export interface CreatePageRequest {
  username: string;
  display_name: string;
  bio?: string;
}

export interface UpdatePageRequest {
  display_name?: string;
  bio?: string;
}

export interface SearchPagesResponse {
  users: Page[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
    has_more: boolean;
  };
}

export interface CheckUsernameResponse {
  available: boolean;
  reason?: "taken" | "reserved";
  message: string;
}

export const pagesApi = {
  create: (data: CreatePageRequest) => api.post<Page>("/pages", data),

  getMe: () => api.get<Page>("/pages/me"),

  update: (data: UpdatePageRequest) => api.patch<Page>("/pages/me", data),

  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append("avatar", file);
    return api.post<Page>("/pages/me/avatar", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },

  deleteAvatar: () => api.delete<Page>("/pages/me/avatar"),

  getByUsername: (username: string) => api.get<Page>(`/pages/${username}`),

  checkUsername: (username: string) =>
    api.get<CheckUsernameResponse>("/pages/check-username", {
      params: { username },
    }),

  search: (query: string, params?: { limit?: number; offset?: number }) =>
    api.get<SearchPagesResponse>("/pages/search", {
      params: { query, ...params },
    }),
};