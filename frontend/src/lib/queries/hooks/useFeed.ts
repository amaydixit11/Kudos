import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../queryClient";
import {
  feedApi,
  FeedFilters,
  PersonalizedFeedFilters,
  TrendingFilters,
} from "@/lib/api/endpoints/feed.api";
import { useAuthStore } from "@/lib/stores/auth.store";

export function useGlobalFeed(filters?: FeedFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.feed.global(filters),
    queryFn: ({ pageParam = 0 }) =>
      feedApi.getGlobal({ ...filters, offset: pageParam }),
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.pagination;
      return pagination.has_more
        ? pagination.offset + pagination.limit
        : undefined;
    },
    initialPageParam: 0,
  });
}

export function usePersonalizedFeed(filters?: PersonalizedFeedFilters) {
  const token = useAuthStore((state) => state.token);
  return useInfiniteQuery({
    queryKey: queryKeys.feed.personalized(filters),
    queryFn: ({ pageParam = 0 }) =>
      feedApi.getPersonalized({ ...filters, offset: pageParam }),
    enabled: !!token, // without one the API answers 401, which sends visitors to the login page
    getNextPageParam: (lastPage) => {
      const pagination = lastPage.pagination;
      return pagination.has_more
        ? pagination.offset + pagination.limit
        : undefined;
    },
    initialPageParam: 0,
  });
}

export function useTrendingFeed(filters?: TrendingFilters) {
  return useQuery({
    queryKey: queryKeys.feed.trending(
      filters?.time_window || "day",
      filters?.limit || 20
    ),
    queryFn: () => feedApi.getTrending(filters),
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
}
