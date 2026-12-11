/**
 * Dịch vụ gọi API phục vụ tính năng nhắn tin trao đổi trực tiếp giữa giảng viên và sinh viên theo lớp học phần.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu của một tin nhắn đơn lẻ trong cuộc hội thoại.
 * @author baodang96
 */
export interface MessageAttachmentItem {
  id: number;
  type: 'IMAGE' | 'PDF';
  fileName: string;
  contentType: string;
  fileSize: number;
  viewUrl: string;
  downloadUrl: string;
}

export interface MessageItem {
  // Mã định danh duy nhất của tin nhắn
  id: number;
  // Mã định danh của cuộc hội thoại chứa tin nhắn này
  conversationId: number;
  // Mã định danh người dùng của người gửi tin nhắn
  senderId: number;
  // Họ và tên hiển thị của người gửi tin nhắn
  senderName: string;
  // Vai trò của người gửi tin nhắn (ví dụ: LECTURER, STUDENT)
  senderRole: string;
  // Nội dung văn bản của tin nhắn
  content: string;
  // Loại tin nhắn (TEXT, IMAGE, PDF, MIXED)
  messageType?: 'TEXT' | 'IMAGE' | 'PDF' | 'MIXED';
  // Danh sách tệp đính kèm (Ảnh / PDF)
  attachments?: MessageAttachmentItem[];
  // Cờ đánh dấu người nhận đã đọc tin nhắn này hay chưa
  isRead: boolean;
  // Thời điểm tin nhắn được tạo (chuỗi thời gian ISO)
  createdAt: string;
}

/**
 * Cấu trúc dữ liệu tóm tắt của một cuộc hội thoại hiển thị trên danh sách hội thoại.
 * @author baodang96
 */
export interface ConversationItem {
  // Mã định danh duy nhất của cuộc hội thoại
  id: number;
  // Mã định danh của khóa học / lớp học phần gắn với cuộc hội thoại
  courseId: number;
  // Tên khóa học / lớp học phần gắn với cuộc hội thoại
  courseName: string;
  // Mã học phần tương ứng của cuộc hội thoại
  courseCode: string;
  // Mã định danh người dùng của đối phương đang trò chuyện cùng
  partnerId: number;
  // Họ và tên của đối phương trong cuộc hội thoại
  partnerName: string;
  // Vai trò của đối phương trong hệ thống
  partnerRole: string;
  // Mã số sinh viên của đối phương (nếu đối phương là sinh viên)
  partnerStudentCode?: string;
  // Mã định danh học kỳ của lớp học phần (tùy chọn)
  semesterId?: number;
  // Tên học kỳ của lớp học phần (tùy chọn)
  semesterName?: string;
  // Cờ cho biết học kỳ của lớp học phần này còn đang hoạt động hay đã kết thúc (tùy chọn)
  isSemesterActive?: boolean;
  // Nội dung tin nhắn gần nhất trong cuộc hội thoại để hiển thị xem trước
  lastMessage?: string;
  // Thời gian gửi của tin nhắn gần nhất trong cuộc hội thoại
  lastMessageTime: string;
  // Số lượng tin nhắn chưa đọc của người dùng hiện tại trong cuộc hội thoại này
  unreadCount: number;
}

/**
 * Cấu trúc dữ liệu đầu vào khi gửi một tin nhắn mới lên server.
 * @author baodang96
 */
export interface SendMessagePayload {
  // Mã định danh cuộc hội thoại đã có sẵn (tùy chọn nếu gửi lần đầu theo courseId và recipientId)
  conversationId?: number;
  // Mã khóa học / lớp học phần liên quan khi khởi tạo tin nhắn mới (tùy chọn)
  courseId?: number;
  // Mã định danh người nhận tin nhắn (tùy chọn khi đã có conversationId)
  recipientId?: number;
  // Nội dung văn bản của tin nhắn cần gửi
  content: string;
}

// Đối tượng dịch vụ cung cấp các phương thức giao tiếp API cho phân hệ trò chuyện (Chat)
export const chatService = {
  /**
   * Lấy danh sách tất cả các cuộc hội thoại của người dùng hiện tại.
   * Cách hoạt động: Không nhận tham số đầu vào, gửi request GET tới `/messages/conversations`
   * và trả về mảng `ConversationItem[]` chứa danh sách các cuộc trò chuyện kèm số tin chưa đọc.
   * @author baodang96
   */
  async getConversations(): Promise<ConversationItem[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách cuộc hội thoại từ Backend
    const response = await api.get('/messages/conversations');
    return response.data;
  },

  /**
   * Lấy toàn bộ lịch sử tin nhắn chi tiết bên trong một cuộc hội thoại cụ thể.
   * Cách hoạt động: Nhận tham số `conversationId`, gửi request GET tới `/messages/conversations/${conversationId}`
   * và trả về mảng các tin nhắn `MessageItem[]` thuộc cuộc hội thoại đó.
   * @author baodang96
   */
  async getMessages(conversationId: number): Promise<MessageItem[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách tin nhắn của cuộc hội thoại được chọn
    const response = await api.get(`/messages/conversations/${conversationId}`);
    return response.data;
  },

  /**
   * Tìm kiếm cuộc hội thoại hiện có hoặc tạo mới một cuộc hội thoại giữa người dùng hiện tại với người dùng đích trong một lớp học phần.
   * Cách hoạt động: Nhận vào `courseId` (mã học phần) và `targetUserId` (mã người muốn nhắn tin cùng),
   * gửi request POST tới `/messages/conversations` với body `{ courseId, targetUserId }` và trả về đối tượng chứa `conversationId`.
   * @author baodang96
   */
  async getOrCreateConversation(courseId: number, targetUserId: number): Promise<{ conversationId: number }> {
    // Biến cục bộ lưu phản hồi HTTP khi yêu cầu lấy hoặc khởi tạo cuộc hội thoại mới
    const response = await api.post('/messages/conversations', {
      courseId,
      targetUserId,
    });
    return response.data;
  },

  /**
   * Gửi một tin nhắn mới vào cuộc hội thoại.
   * Cách hoạt động: Nhận đối tượng `payload` kiểu `SendMessagePayload` chứa nội dung tin nhắn và thông tin hội thoại/người nhận,
   * gửi request POST tới `/messages/send` và trả về đối tượng `MessageItem` vừa được lưu trên server.
   * @author baodang96
   */
  async sendMessage(payload: SendMessagePayload): Promise<MessageItem> {
    // Biến cục bộ lưu phản hồi HTTP trả về thông tin tin nhắn vừa gửi thành công
    const response = await api.post('/messages/send', payload);
    return response.data;
  },

  /**
   * Gửi tin nhắn kèm tối đa 5 tệp đính kèm (Ảnh JPG/PNG/WebP <= 5MB, PDF <= 10MB).
   */
  async sendMessageWithAttachments(
    params: { conversationId?: number; courseId?: number; recipientId?: number; content?: string },
    files: File[],
    onUploadProgress?: (percent: number) => void
  ): Promise<MessageItem> {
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
    if (params.content !== undefined && params.content.trim().length > 0) {
      formData.append('content', params.content.trim());
    }
    files.forEach((file) => {
      formData.append('files', file);
    });

    const response = await api.post('/messages/send-with-attachments', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (onUploadProgress && progressEvent.total) {
          const percent = Math.min(100, Math.round((progressEvent.loaded * 100) / progressEvent.total));
          onUploadProgress(percent);
        }
      },
    });
    return response.data;
  },

  /**
   * Làm mới cặp Presigned GET URL (viewUrl & downloadUrl) cho một tệp đính kèm khi URL cũ hết hạn.
   */
  async refreshAttachmentUrls(
    attachmentId: number
  ): Promise<{ attachmentId: number; viewUrl: string; downloadUrl: string }> {
    const response = await api.get(`/messages/attachments/${attachmentId}/urls`);
    return response.data;
  },

  /**
   * Đánh dấu toàn bộ tin nhắn chưa đọc trong một cuộc hội thoại là đã đọc.
   * Cách hoạt động: Nhận tham số `conversationId`, gửi request PUT tới `/messages/conversations/${conversationId}/read`
   * để cập nhật trạng thái đã đọc trên cơ sở dữ liệu và không trả về dữ liệu.
   * @author baodang96
   */
  async markAsRead(conversationId: number): Promise<void> {
    await api.put(`/messages/conversations/${conversationId}/read`);
  },
};

export default chatService;
