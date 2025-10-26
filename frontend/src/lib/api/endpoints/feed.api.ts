// src/lib/api/endpoints/feed.api.ts
import { api } from "../client";
import type { Post } from "./posts.api";

export interface FeedPost extends Post {
  queue_distribution?: {
    queue_0: number;
    queue_1: number;
    queue_2: number;
  };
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

export interface FeedFilters {
  limit?: number;
  offset?: number;
  queue_levels?: number[];
  sort_by?: "visibility_score" | "created_at" | "tokens";
}

export interface PersonalizedFeedFilters {
  limit?: number;
  offset?: number;
  min_tokens?: number;
  max_queue_level?: number;
}

export interface TrendingFilters {
  time_window?: "hour" | "day" | "week";
  limit?: number;
}

export const feedApi = {
  // Get global feed (hot content)
  getGlobal: (params?: FeedFilters) =>
    api.get<FeedResponse>("/feed/global", { params }),

  // Get personalized feed (requires auth)
  getPersonalized: (params?: PersonalizedFeedFilters) =>
    api.get<FeedResponse>("/feed/personalized", { params }),

  // Get trending posts
  getTrending: (params?: TrendingFilters) =>
    api.get<FeedResponse>("/feed/trending", { params }),
};
