import api from './api';
import { ConversationDto, MessageDto, SendMessageRequest } from '@/types';
import { websocketService } from './websocketService';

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
   * Gửi tin nhắn: ưu tiên WebSocket nếu online, fallback REST API nếu offline/đang kết nối
   */
  async sendMessage(request: SendMessageRequest): Promise<MessageDto> {
    if (websocketService.isConnected()) {
      const sent = websocketService.sendMessage(request);
      if (sent) {
        // Trả về optimistic/placeholder, STOMP sẽ broadcast lại sau
        return {
          id: Date.now(),
          conversationId: request.conversationId || 0,
          senderId: 0,
          senderName: '',
          senderRole: '',
          content: request.content,
          isRead: false,
          createdAt: new Date().toISOString(),
        };
      }
    }

    // Fallback qua REST API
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
