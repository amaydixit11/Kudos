import { api } from "../client";

export interface FollowStatusResponse {
  is_following: boolean;
}

export const followsApi = {
  follow: (username: string) => api.post(`/follows/${username}/follow`, {}),
  
  unfollow: (username: string) => api.delete(`/follows/${username}/follow`),
  
  getStatus: (username: string) => api.get<FollowStatusResponse>(`/follows/${username}/status`),
};
