import api from './api';
import {
  ConversationDto,
  LocalAttachmentFile,
  MessageDto,
  SendMessageRequest,
} from '@/types';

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
   * Gửi tin nhắn kèm tối đa 5 tệp đính kèm (Ảnh / PDF) lưu trên AWS S3
   */
  async sendMessageWithAttachments(
    params: {
      conversationId?: number;
      courseId?: number;
      recipientId?: number;
      content?: string;
    },
    files: LocalAttachmentFile[]
  ): Promise<MessageDto> {
    const formData = new FormData();

    if (params.conversationId !== undefined) {
      formData.append('conversationId', String(params.conversationId));
    }
    if (params.courseId !== undefined) {
      formData.append('courseId', String(params.courseId));
    }
    if (params.recipientId !== undefined) {
      formData.append('recipientId', String(params.recipientId));
    }
    if (params.content && params.content.trim().length > 0) {
      formData.append('content', params.content.trim());
    }

    for (const file of files) {
      formData.append('files', {
        uri: file.uri,
        name: file.name,
        type: file.mimeType,
      } as any);
    }

    const response = await api.post('/messages/send-with-attachments', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      timeout: 60000,
    });
    return response.data;
  },

  /**
   * Làm mới presigned URL xem/tải cho tệp đính kèm
   */
  async refreshAttachmentUrls(
    attachmentId: number
  ): Promise<{ attachmentId: number; viewUrl: string; downloadUrl: string }> {
    const response = await api.get(`/messages/attachments/${attachmentId}/urls`);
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
