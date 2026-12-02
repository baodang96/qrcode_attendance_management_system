import { useState, useEffect } from 'react';
import notificationService, { NotificationItem } from '../services/notificationService';

/**
 * Component trang Quản Lý và Hiển Thị Thông Báo của người dùng.
 * Cách hoạt động: Tải danh sách thông báo và số lượng thông báo chưa đọc từ máy chủ khi mở trang,
 * sắp xếp ưu tiên các thông báo hệ thống lên đầu kèm thời gian mới nhất, hỗ trợ người dùng đánh dấu
 * đã đọc từng mục hoặc toàn bộ, xóa thông báo không cần thiết và tự động chuyển đổi URL trong nội dung thành liên kết bấm được.
 * @author baodang96
 */
export default function NotificationsPage() {
  // State lưu danh sách các mục thông báo của người dùng hiện tại
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  // State theo dõi trạng thái đang tải danh sách thông báo từ API
  const [loading, setLoading] = useState<boolean>(true);
  // State lưu tổng số lượng thông báo chưa đọc để hiển thị trên tiêu đề trang
  const [unreadCount, setUnreadCount] = useState<number>(0);

  /**
   * Hàm bất đồng bộ tải danh sách thông báo và số lượng chưa đọc từ máy chủ.
   * Cách hoạt động: Bật trạng thái `loading`, gọi song song 2 API lấy tối đa 100 thông báo đầu tiên
   * và tổng số thông báo chưa đọc; sau đó sao chép và sắp xếp danh sách sao cho thông báo hệ thống (`SYSTEM`)
   * được ưu tiên xếp trước rồi đến thứ tự thời gian tạo mới nhất giảm dần, cập nhật vào state và tắt `loading`.
   * @author baodang96
   */
  const fetchNotifications = async () => {
    try {
      setLoading(true);
      // Gọi đồng thời API lấy mảng dữ liệu thông báo (data) và số lượng thông báo chưa đọc (count)
      const [data, count] = await Promise.all([
        notificationService.getNotifications(0, 100),
        notificationService.getUnreadCount(),
      ]);
      // Mảng danh sách thông báo đã được sắp xếp ưu tiên theo phân loại hệ thống và thời gian tạo mới nhất
      const sorted = [...data].sort((a, b) => {
        // Trọng số ưu tiên của thông báo a (1 nếu thuộc loại SYSTEM, 2 nếu thuộc loại khác)
        const pA = a.tagType === 'SYSTEM' || a.type === 'SYSTEM' ? 1 : 2;
        // Trọng số ưu tiên của thông báo b (1 nếu thuộc loại SYSTEM, 2 nếu thuộc loại khác)
        const pB = b.tagType === 'SYSTEM' || b.type === 'SYSTEM' ? 1 : 2;
        if (pA !== pB) return pA - pB;
        return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
      });
      setNotifications(sorted);
      setUnreadCount(count);
    } catch (err) {
      console.error('Failed to load notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Hook khởi chạy một lần duy nhất khi component được gắn (mount) để tải danh sách thông báo ban đầu.
   * @author baodang96
   */
  useEffect(() => {
    fetchNotifications();
  }, []);

  /**
   * Hàm xử lý sự kiện đánh dấu toàn bộ thông báo của người dùng thành đã đọc.
   * Cách hoạt động: Gọi API `markAllAsRead()` lên máy chủ, sau đó cập nhật thuộc tính `isRead: true`
   * cho tất cả thông báo trong state `notifications` và đưa bộ đếm `unreadCount` về 0.
   * @author baodang96
   */
  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  /**
   * Hàm xử lý sự kiện khi người dùng nhấp chuột vào một mục thông báo cụ thể.
   * Cách hoạt động: Nhận đối tượng thông báo `item`, kiểm tra nếu thông báo chưa được đọc (`!item.isRead`)
   * thì gọi API đánh dấu đã đọc theo `item.id`, cập nhật trạng thái `isRead: true` cho mục đó trong state
   * và giảm số lượng thông báo chưa đọc `unreadCount` đi 1 (đảm bảo không âm).
   * @author baodang96
   */
  const handleItemClick = async (item: NotificationItem) => {
    if (!item.isRead) {
      try {
        await notificationService.markAsRead(item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch (err) {
        console.error('Failed to mark as read:', err);
      }
    }
  };

  /**
   * Hàm xử lý sự kiện xóa một thông báo khỏi danh sách.
   * Cách hoạt động: Nhận sự kiện chuột `e` và mã thông báo `id`, ngăn sự kiện click lan lên thẻ cha
   * (`e.stopPropagation()`), hiển thị hộp thoại xác nhận với người dùng; nếu đồng ý thì gọi API xóa thông báo,
   * lọc bỏ thông báo đó khỏi state `notifications` và giảm `unreadCount` đi 1 nếu thông báo bị xóa chưa từng được đọc.
   * @author baodang96
   */
  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!confirm('Bạn có chắc chắn muốn xóa thông báo này?')) return;
    try {
      await notificationService.deleteNotification(id);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
      // Tìm lại đối tượng thông báo vừa xóa trong danh sách hiện tại để kiểm tra trạng thái chưa đọc
      const deletedItem = notifications.find((n) => n.id === id);
      if (deletedItem && !deletedItem.isRead) {
        setUnreadCount((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      console.error('Failed to delete notification:', err);
    }
  };

  /**
   * Hàm tiện ích định dạng chuỗi thời gian ISO sang định dạng ngày giờ dễ đọc cho người dùng Việt Nam.
   * Cách hoạt động: Nhận chuỗi thời gian `dateString` (tùy chọn), nếu không có giá trị thì trả về chuỗi rỗng;
   * ngược lại chuyển thành đối tượng `Date`, trích xuất giờ, phút, ngày, tháng, năm (bổ sung số 0 ở đầu nếu nhỏ hơn 10)
   * và trả về chuỗi theo định dạng `HH:mm DD/MM/YYYY`.
   * @author baodang96
   */
  const formatTimestamp = (dateString?: string) => {
    if (!dateString) return '';
    // Đối tượng Date được khởi tạo từ chuỗi thời gian của thông báo
    const date = new Date(dateString);
    // Chuỗi giờ trong ngày được chuẩn hóa đủ 2 chữ số
    const hours = date.getHours().toString().padStart(2, '0');
    // Chuỗi phút được chuẩn hóa đủ 2 chữ số
    const minutes = date.getMinutes().toString().padStart(2, '0');
    // Chuỗi ngày trong tháng được chuẩn hóa đủ 2 chữ số
    const day = date.getDate().toString().padStart(2, '0');
    // Chuỗi tháng trong năm (cộng thêm 1 do getMonth tính từ 0) chuẩn hóa đủ 2 chữ số
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    // Số năm đầy đủ gồm 4 chữ số
    const year = date.getFullYear();
    return `${hours}:${minutes} ${day}/${month}/${year}`;
  };

  /**
   * Hàm phân tích nội dung văn bản thông báo và tự động chuyển đổi các đường dẫn URL thành thẻ liên kết `<a>`.
   * Cách hoạt động: Nhận chuỗi nội dung `content`, sử dụng biểu thức chính quy `urlRegex` để tách chuỗi thành
   * các phần văn bản thường và URL; duyệt qua từng phần để kết xuất thẻ `<a>` mở trong tab mới (kèm chặn nổi bọt sự kiện click)
   * đối với URL hoặc thẻ `<span>` đối với văn bản thông thường.
   * @author baodang96
   */
  const renderFormattedBody = (content: string) => {
    // Biểu thức chính quy nhận diện các đường dẫn web bắt đầu bằng http:// hoặc https://
    const urlRegex = /(https?:\/\/[^\s]+)/g;
    // Mảng các đoạn văn bản và đường dẫn URL sau khi tách chuỗi nội dung
    const parts = content.split(urlRegex);

    return parts.map((part, index) => {
      if (part.match(urlRegex)) {
        return (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0055c9] hover:underline font-medium break-all"
            onClick={(e) => e.stopPropagation()}
          >
            {part}
          </a>
        );
      }
      return <span key={index}>{part}</span>;
    });
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Main Container Card (Matching Image 2) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-[#022448]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
              <h1 className="text-xl font-black text-[#022448]">Thông báo</h1>
            </div>
            <p className="text-xs text-slate-500 font-medium mt-1">
              {unreadCount > 0 ? `${unreadCount} thông báo chưa đọc` : 'Không có thông báo chưa đọc'}
            </p>
          </div>

          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 hover:text-[#0055c9] transition-colors"
            >
              <span>✓</span>
              <span>Đánh dấu tất cả đã đọc</span>
            </button>
          )}
        </div>

        {/* List of Notifications */}
        {loading ? (
          <div className="py-20 text-center text-slate-400 text-sm">
            Đang tải thông báo...
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-20 text-center">
            <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mx-auto mb-3 text-slate-400">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
              </svg>
            </div>
            <p className="font-bold text-slate-700 text-base">Chưa có thông báo nào</p>
            <p className="text-xs text-slate-400 mt-1">
              Các thông báo điểm danh, lịch học và cập nhật từ giảng viên sẽ xuất hiện tại đây.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((item) => (
              <div
                key={item.id}
                onClick={() => handleItemClick(item)}
                className={`py-4 px-2 -mx-2 rounded-xl transition-all cursor-pointer ${
                  !item.isRead ? 'bg-blue-50/20 hover:bg-blue-50/40' : 'hover:bg-slate-50/80'
                }`}
              >
                {/* Header row: Dot + Title + Tag + Trash button */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {!item.isRead ? (
                      <span className="w-2 h-2 rounded-full bg-[#0055c9] shrink-0" />
                    ) : (
                      <span className="w-2 h-2 shrink-0" />
                    )}
                    <h3 className="text-sm font-bold text-[#022448] truncate">
                      {item.title}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Tag badge */}
                    {item.tagType === 'USER' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-[#0055c9] border border-blue-200">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                        <span>{item.tag || 'Giảng viên'}</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                        <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        <span>{item.tag || 'Hệ thống'}</span>
                      </span>
                    )}

                    {/* Trash Delete button */}
                    <button
                      onClick={(e) => handleDelete(e, item.id)}
                      className="text-slate-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-colors ml-1"
                      title="Xóa thông báo"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Body Content */}
                {item.body && (
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-1.5 pl-4">
                    {renderFormattedBody(item.body)}
                  </p>
                )}

                {/* Timestamp */}
                <p className="text-xs text-slate-400 font-medium mt-1.5 pl-4">
                  {formatTimestamp(item.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
