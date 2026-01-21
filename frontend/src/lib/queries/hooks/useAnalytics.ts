import { useQuery } from "@tanstack/react-query";
import { analyticsApi } from "@/lib/api/endpoints/analytics.api";

export function useAnalytics() {
  return useQuery({
    queryKey: ['analytics', 'summary'],
    queryFn: () => analyticsApi.getSummary(),
  });
}
