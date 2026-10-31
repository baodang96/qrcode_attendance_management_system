import api from './api';

export interface MessageItem {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderRole: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

export interface ConversationItem {
  id: number;
  courseId: number;
  courseName: string;
  courseCode: string;
  partnerId: number;
  partnerName: string;
  partnerRole: string;
  partnerStudentCode?: string;
  semesterId?: number;
  semesterName?: string;
  isSemesterActive?: boolean;
  lastMessage?: string;
  lastMessageTime: string;
  unreadCount: number;
}

export interface SendMessagePayload {
  conversationId?: number;
  courseId?: number;
  recipientId?: number;
  content: string;
}

export const chatService = {
  async getConversations(): Promise<ConversationItem[]> {
    const response = await api.get('/messages/conversations');
    return response.data;
  },

  async getMessages(conversationId: number): Promise<MessageItem[]> {
    const response = await api.get(`/messages/conversations/${conversationId}`);
    return response.data;
  },

  async getOrCreateConversation(courseId: number, targetUserId: number): Promise<{ conversationId: number }> {
    const response = await api.post('/messages/conversations', {
      courseId,
      targetUserId,
    });
    return response.data;
  },

  async sendMessage(payload: SendMessagePayload): Promise<MessageItem> {
    const response = await api.post('/messages/send', payload);
    return response.data;
  },

  async markAsRead(conversationId: number): Promise<void> {
    await api.put(`/messages/conversations/${conversationId}/read`);
  },
};

export default chatService;
