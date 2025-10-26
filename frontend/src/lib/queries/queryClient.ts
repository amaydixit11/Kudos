import { QueryClient, DefaultOptions } from "@tanstack/react-query";
import { ApiError } from "@/lib/api";
import { useToast } from "@/lib/stores";
const queryConfig: DefaultOptions = {
  queries: {
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 10 * 60 * 1000, // 10 minutes
    refetchOnWindowFocus: false,
    refetchOnMount: true,
    refetchOnReconnect: true,
    retry: (failureCount, error) => {
      if (error instanceof ApiError) {
        // Don't retry on 4xx errors (except 408 timeout)
        if (
          error.statusCode >= 400 &&
          error.statusCode < 500 &&
          error.statusCode !== 408
        ) {
          return false;
        }
      }
      return failureCount < 2;
    },
  },
  mutations: {
    retry: false,
    onError: (error) => {
      // Global error handling for mutations
      const { toast } = useToast();
    //   if (error instanceof ApiError) {
    //     toast.error(error.message);
    //   }
    },
  },
};
export const queryClient = new QueryClient({
  defaultOptions: queryConfig,
});
// src/lib/queries/keys.ts
export const queryKeys = {
  // Auth
  auth: {
    me: ["auth", "me"] as const,
  },
  // Posts
  posts: {
    all: ["posts"] as const,
    lists: () => [...queryKeys.posts.all, "list"] as const,
    list: (filters: { limit?: number; offset?: number; sort_by?: string }) =>
      [...queryKeys.posts.lists(), filters] as const,
    details: () => [...queryKeys.posts.all, "detail"] as const,
    detail: (id: string) => [...queryKeys.posts.details(), id] as const,
    userPosts: (
      username: string,
      filters?: { limit?: number; offset?: number }
    ) => [...queryKeys.posts.all, "user", username, filters] as const,
  },
  // Comments
  comments: {
    all: ["comments"] as const,
    byPost: (postId: string, filters?: { limit?: number; offset?: number }) =>
      [...queryKeys.comments.all, "post", postId, filters] as const,
    detail: (commentId: string) =>
      [...queryKeys.comments.all, "detail", commentId] as const,
  },
  // Tokens
  tokens: {
    balance: ["tokens", "balance"] as const,
    transactions: (filters?: { limit?: number; offset?: number }) =>
      ["tokens", "transactions", filters] as const,
    commentCost: ["tokens", "comment-cost"] as const,
  },
  // Feed
  feed: {
    global: (filters?: {
      limit?: number;
      offset?: number;
      queue_levels?: number[];
    }) => ["feed", "global", filters] as const,
    personalized: (filters?: { limit?: number; offset?: number }) =>
      ["feed", "personalized", filters] as const,
    trending: (timeWindow: string = "day", limit: number = 20) =>
      ["feed", "trending", { timeWindow, limit }] as const,
  },
  // Profile/Pages
  pages: {
    all: ["pages"] as const,
    me: ["pages", "me"] as const,
    detail: (username: string) => ["pages", "detail", username] as const,
    search: (query: string, filters?: { limit?: number; offset?: number }) =>
      ["pages", "search", query, filters] as const,
  },
};
