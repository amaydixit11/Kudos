import { useQuery } from "@tanstack/react-query";
import { leaderboardApi } from "@/lib/api/endpoints/leaderboard.api";

export function useTopCreators(limit = 10) {
  return useQuery({
    queryKey: ['leaderboard', 'creators', limit],
    queryFn: () => leaderboardApi.getTopCreators(limit),
  });
}

export function useTopSpenders(limit = 10) {
  return useQuery({
    queryKey: ['leaderboard', 'spenders', limit],
    queryFn: () => leaderboardApi.getTopSpenders(limit),
  });
}
