import api from './api';
import { ConversationDto, MessageDto, SendMessageRequest } from '@/types';

export const messageService = {
  /**
   * Lấy danh sách cuộc hội thoại của user
   */
  async getConversations(): Promise<ConversationDto[]> {
    const response = await api.get('/messages/conversations');
    return response.data;
  },

  /**
   * Tìm hoặc tạo hội thoại giữa SV và GV trong 1 lớp học phần
   */
  async getOrCreateConversation(courseId: number, targetUserId: number): Promise<{ conversationId: number }> {
    const response = await api.post('/messages/conversations', {
      courseId,
      targetUserId,
    });
    return response.data;
  },

  /**
   * Lấy danh sách tin nhắn trong cuộc hội thoại
   */
  async getMessages(conversationId: number): Promise<MessageDto[]> {
    const response = await api.get(`/messages/conversations/${conversationId}`);
    return response.data;
  },

  /**
   * Gửi tin nhắn qua REST API (backend tự động lưu DB, broadcast STOMP WebSocket và gửi FCM push)
   */
  async sendMessage(request: SendMessageRequest): Promise<MessageDto> {
    const response = await api.post('/messages/send', request);
    return response.data;
  },

  /**
   * Đánh dấu đã đọc các tin nhắn
   */
  async markAsRead(conversationId: number): Promise<void> {
    await api.put(`/messages/conversations/${conversationId}/read`);
  },
};

export default messageService;
