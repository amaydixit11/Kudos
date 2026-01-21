import { api } from "../client";

export interface AnalyticsSummary {
  daily_earnings: {
    date: string;
    amount: number;
  }[];
  top_posts: {
    post_id: string;
    content: string;
    total_tokens_received: string;
    created_at: string;
    comments_count: number;
  }[];
  totals: {
    lifetime: number;
    last_30d: number;
  };
}

export const analyticsApi = {
  getSummary: () => api.get<AnalyticsSummary>('/analytics/summary'),
};
