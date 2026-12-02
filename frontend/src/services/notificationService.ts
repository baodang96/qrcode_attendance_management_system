/**
 * Dịch vụ gọi API quản lý thông báo hệ thống và thông báo tin nhắn cho người dùng.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu của một mục thông báo gửi tới người dùng.
 * @author baodang96
 */
export interface NotificationItem {
  // Mã định danh duy nhất của thông báo
  id: number;
  // Phân loại thông báo (tin nhắn mới, thông báo chung, mở phiên điểm danh, hoặc loại mở rộng khác)
  type: 'MESSAGE' | 'ANNOUNCEMENT' | 'SESSION_OPENED' | string;
  // Tiêu đề tóm tắt của thông báo
  title: string;
  // Nội dung chi tiết của thông báo
  body: string;
  // Chuỗi JSON chứa siêu dữ liệu đính kèm phục vụ điều hướng nhanh khi nhấn vào thông báo (tùy chọn)
  dataJson?: string;
  // Cờ đánh dấu thông báo đã được người dùng đọc hay chưa
  isRead: boolean;
  // Nhãn hiển thị bổ sung trên thông báo (tùy chọn)
  tag?: string;
  // Phân loại nguồn gắn nhãn thông báo như hệ thống hoặc người dùng (tùy chọn)
  tagType?: 'SYSTEM' | 'USER' | string;
  // Thời điểm thông báo được khởi tạo (chuỗi thời gian ISO)
  createdAt: string;
}

// Đối tượng dịch vụ cung cấp các phương thức giao tiếp API quản lý thông báo cá nhân
export const notificationService = {
  /**
   * Lấy danh sách thông báo của người dùng hiện tại có hỗ trợ phân trang.
   * Cách hoạt động: Nhận vào chỉ số trang `page` (mặc định `0`) và kích thước trang `size` (mặc định `50`),
   * gửi request GET tới `/notifications` kèm tham số phân trang và trả về mảng `NotificationItem[]`.
   * @author baodang96
   */
  async getNotifications(page = 0, size = 50): Promise<NotificationItem[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách thông báo theo trang từ server
    const response = await api.get('/notifications', {
      params: { page, size },
    });
    return response.data;
  },

  /**
   * Lấy tổng số lượng thông báo chưa đọc của người dùng đang đăng nhập.
   * Cách hoạt động: Gửi request GET tới `/notifications/unread-count`, đọc trường `unreadCount` từ dữ liệu phản hồi
   * và trả về con số nguyên tương ứng (mặc định trả về `0` nếu dữ liệu trống).
   * @author baodang96
   */
  async getUnreadCount(): Promise<number> {
    // Biến cục bộ lưu phản hồi HTTP chứa số lượng thông báo chưa đọc
    const response = await api.get('/notifications/unread-count');
    return response.data?.unreadCount || 0;
  },

  /**
   * Đánh dấu một thông báo cụ thể là đã đọc.
   * Cách hoạt động: Nhận mã thông báo `id`, gửi request PUT tới `/notifications/${id}/read`
   * để cập nhật trạng thái đã đọc trên server và không trả về giá trị.
   * @author baodang96
   */
  async markAsRead(id: number): Promise<void> {
    await api.put(`/notifications/${id}/read`);
  },

  /**
   * Đánh dấu tất cả thông báo hiện có của người dùng là đã đọc.
   * Cách hoạt động: Không nhận tham số đầu vào, gửi request PUT tới `/notifications/read-all`
   * để cập nhật đồng loạt trạng thái đã đọc cho mọi thông báo của tài khoản hiện tại.
   * @author baodang96
   */
  async markAllAsRead(): Promise<void> {
    await api.put('/notifications/read-all');
  },

  /**
   * Xóa vĩnh viễn một thông báo khỏi hộp thư thông báo của người dùng.
   * Cách hoạt động: Nhận mã thông báo `id`, gửi request DELETE tới `/notifications/${id}`
   * để xóa bản ghi thông báo trên Backend.
   * @author baodang96
   */
  async deleteNotification(id: number): Promise<void> {
    await api.delete(`/notifications/${id}`);
  },
};

export default notificationService;
