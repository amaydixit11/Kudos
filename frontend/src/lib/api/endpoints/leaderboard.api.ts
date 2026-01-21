import { api } from "../client";

export interface Creator {
  page_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  total_tokens_earned: string; // Decimal comes as string
  followers_count: number;
}

export interface Spender {
  page_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  tokens_spent_lifetime: string; // Decimal comes as string
}

export const leaderboardApi = {
  getTopCreators: (limit = 10) => api.get<{ creators: Creator[] }>(`/leaderboard/creators?limit=${limit}`),
  
  getTopSpenders: (limit = 10) => api.get<{ spenders: Spender[] }>(`/leaderboard/spenders?limit=${limit}`),
};
