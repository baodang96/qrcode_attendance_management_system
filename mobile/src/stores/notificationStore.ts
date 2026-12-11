import { create } from 'zustand';
import { NotificationLogDto } from '@/types';
import notificationService from '@/services/notificationService';

interface NotificationState {
  notifications: NotificationLogDto[];
  unreadCount: number;
  isLoading: boolean;

  fetchNotifications: () => Promise<void>;
  fetchUnreadCount: () => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: number) => Promise<void>;
  addIncomingNotification: (noti: NotificationLogDto) => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async () => {
    set({ isLoading: true });
    try {
      const [list, count] = await Promise.all([
        notificationService.getNotifications(0, 50),
        notificationService.getUnreadCount(),
      ]);
      // Chỉ hiển thị thông báo Hệ thống và Giảng viên, loại bỏ tin nhắn chat
      const filtered = (list || []).filter((n) => n.type !== 'MESSAGE');
      // Sắp xếp ưu tiên: Hệ thống trước, Giảng viên sau, cùng cấp sắp theo thời gian mới nhất
      const sorted = [...filtered].sort((a, b) => {
        const pA = a.tagType === 'SYSTEM' || a.type === 'SYSTEM' ? 1 : 2;
        const pB = b.tagType === 'SYSTEM' || b.type === 'SYSTEM' ? 1 : 2;
        if (pA !== pB) return pA - pB;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
      set({ notifications: sorted, unreadCount: count, isLoading: false });
    } catch (e) {
      console.warn('Failed to load notifications:', e);
      set({ isLoading: false });
    }
  },

  fetchUnreadCount: async () => {
    try {
      const count = await notificationService.getUnreadCount();
      set({ unreadCount: count });
    } catch (e) {
      console.warn('Failed to load unread count:', e);
    }
  },

  markAsRead: async (id: number) => {
    try {
      await notificationService.markAsRead(id);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, isRead: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch (e) {
      console.warn('Failed to mark notification as read:', e);
    }
  },

  markAllAsRead: async () => {
    try {
      await notificationService.markAllAsRead();
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        unreadCount: 0,
      }));
    } catch (e) {
      console.warn('Failed to mark all notifications as read:', e);
    }
  },

  deleteNotification: async (id: number) => {
    try {
      await notificationService.deleteNotification(id);
      const target = get().notifications.find((n) => n.id === id);
      set((state) => ({
        notifications: state.notifications.filter((n) => n.id !== id),
        unreadCount: target && !target.isRead ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
      }));
    } catch (e) {
      console.warn('Failed to delete notification:', e);
    }
  },

  addIncomingNotification: (noti: NotificationLogDto) => {
    if (noti.type === 'MESSAGE') return; // Không hiển thị tin nhắn vào danh sách thông báo
    set((state) => {
      if (noti.id != null && state.notifications.some((n) => n.id === noti.id)) {
        return state;
      }
      const updated = [noti, ...state.notifications];
      const sorted = [...updated].sort((a, b) => {
        const pA = a.tagType === 'SYSTEM' || a.type === 'SYSTEM' ? 1 : 2;
        const pB = b.tagType === 'SYSTEM' || b.type === 'SYSTEM' ? 1 : 2;
        if (pA !== pB) return pA - pB;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
      return {
        notifications: sorted,
        unreadCount: noti.isRead ? state.unreadCount : state.unreadCount + 1,
      };
    });
  },
}));
