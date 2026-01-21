import { api } from "../client";

export interface Notification {
  notification_id: string;
  type: 'token_earned' | 'comment_reply' | 'tax_collected' | 'stipend_received' | 'post_boosted' | 'unlike_refund';
  title: string;
  message: string;
  reference_type?: string;
  reference_id?: string;
  is_read: boolean;
  created_at: string;
  reference_data?: any;
}

export interface NotificationsResponse {
  notifications: Notification[];
}

export const notificationsApi = {
  getNotifications: (limit = 20, offset = 0) => 
    api.get<NotificationsResponse>(`/notifications?limit=${limit}&offset=${offset}`),
  
  getUnreadCount: () => api.get<{ count: number }>('/notifications/unread-count'),
  
  markAsRead: (id: string) => api.put(`/notifications/${id}/read`, {}),
  
  markAllAsRead: () => api.put('/notifications/read-all', {}),
};
