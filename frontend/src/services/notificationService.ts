import api from './api';

export interface NotificationItem {
  id: number;
  type: 'MESSAGE' | 'ANNOUNCEMENT' | 'SESSION_OPENED' | string;
  title: string;
  body: string;
  dataJson?: string;
  isRead: boolean;
  tag?: string;
  tagType?: 'SYSTEM' | 'USER' | string;
  createdAt: string;
}

export const notificationService = {
  async getNotifications(page = 0, size = 50): Promise<NotificationItem[]> {
    const response = await api.get('/notifications', {
      params: { page, size },
    });
    return response.data;
  },

  async getUnreadCount(): Promise<number> {
    const response = await api.get('/notifications/unread-count');
    return response.data?.unreadCount || 0;
  },

  async markAsRead(id: number): Promise<void> {
    await api.put(`/notifications/${id}/read`);
  },

  async markAllAsRead(): Promise<void> {
    await api.put('/notifications/read-all');
  },

  async deleteNotification(id: number): Promise<void> {
    await api.delete(`/notifications/${id}`);
  },
};

export default notificationService;
