import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { followsApi } from "@/lib/api/endpoints/follows.api";
import { queryKeys } from "../queryClient";
import { WATCH_ONLY } from "@/lib/utils/constants";

export function useFollowStatus(username: string) {
  return useQuery({
    queryKey: ['follows', 'status', username],
    queryFn: () => followsApi.getStatus(username),
    enabled: !!username && !WATCH_ONLY,
  });
}

export function useFollow(username: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => followsApi.follow(username),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follows', 'status', username] });
      // Invalidate profile to update follower count if we had that query
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles.detail(username) });
    },
  });
}

export function useUnfollow(username: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => followsApi.unfollow(username),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['follows', 'status', username] });
      queryClient.invalidateQueries({ queryKey: queryKeys.profiles.detail(username) });
    },
  });
}
