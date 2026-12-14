import React from 'react';
import { createPortal } from 'react-dom';

// Định nghĩa kiểu dữ liệu đầu vào (props) cho hộp thoại thông báo dùng chung toàn hệ thống
export interface NotificationModalProps {
  // Cờ kiểm soát trạng thái hiển thị hoặc ẩn hộp thoại thông báo
  isOpen: boolean;
  // Hàm callback được gọi khi người dùng đóng hộp thoại hoặc nhấn nút xác nhận
  onClose: () => void;
  // Phân loại mức độ thông báo để áp dụng bảng màu và biểu tượng tương ứng (mặc định là 'info')
  type?: 'success' | 'warning' | 'error' | 'info';
  // Tiêu đề chính của hộp thoại thông báo
  title: string;
  // Nội dung thông điệp chính cần truyền đạt tới người dùng
  message: string;
  // Nhãn hiển thị trên nút xác nhận đóng thông báo (mặc định là 'Đã Hiểu')
  confirmText?: string;
  // Nội dung chú thích phụ hiển thị bên dưới thông điệp chính (tùy chọn)
  subMessage?: string;
}

/**
 * Component hiển thị hộp thoại thông báo (Modal) đồng bộ giao diện theo từng loại trạng thái.
 * Cách hoạt động:
 * - Kiểm tra cờ `isOpen`; nếu đang đóng (`false`) thì trả về `null` không kết xuất giao diện.
 * - Dựa vào tham số `type` (`success`, `warning`, `error`, `info`), gọi hàm `getTheme()` để lấy bộ màu sắc, viền, nhãn huy hiệu và biểu tượng SVG phù hợp.
 * - Hiển thị tiêu đề, thông điệp chính, thông điệp phụ (nếu có) cùng nút đóng thông qua `createPortal` gắn vào `document.body`.
 *
 * @author baodang96
 */
export const NotificationModal: React.FC<NotificationModalProps> = ({
  isOpen,
  onClose,
  type = 'info',
  title,
  message,
  confirmText = 'Đã Hiểu',
  subMessage,
}) => {
  if (!isOpen) return null;

  /**
   * Hàm xác định cấu hình giao diện (biểu tượng SVG, màu nền, viền và nhãn phân loại) theo loại thông báo `type`.
   * Cách hoạt động:
   * - Kiểm tra giá trị `type` bằng cấu trúc `switch-case` (`success`, `warning`, `error`, và mặc định `info`).
   * - Trả về đối tượng chứa các thuộc tính CSS Tailwind và phần tử icon tương ứng cho từng mức độ thông báo.
   *
   * @author baodang96
   */
  const getTheme = () => {
    switch (type) {
      case 'success':
        return {
          icon: (
            <svg className="w-8 h-8 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
          ),
          iconBg: 'bg-emerald-100 border-emerald-300',
          btnBg: 'bg-emerald-600 hover:bg-emerald-700 text-white',
          border: 'border-emerald-200',
          badgeText: 'Thao tác thành công',
          badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        };
      case 'warning':
        return {
          icon: (
            <svg className="w-8 h-8 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          ),
          iconBg: 'bg-amber-100 border-amber-300',
          btnBg: 'bg-amber-600 hover:bg-amber-700 text-white',
          border: 'border-amber-200',
          badgeText: 'Cảnh báo hệ thống',
          badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
        };
      case 'error':
        return {
          icon: (
            <svg className="w-8 h-8 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ),
          iconBg: 'bg-rose-100 border-rose-300',
          btnBg: 'bg-rose-600 hover:bg-rose-700 text-white',
          border: 'border-rose-200',
          badgeText: 'Lỗi / Không hợp lệ',
          badgeBg: 'bg-rose-50 text-rose-800 border-rose-200',
        };
      case 'info':
      default:
        return {
          icon: (
            <svg className="w-8 h-8 text-[#0055c9]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
          iconBg: 'bg-[#e5eeff] border-[#adc8f5]',
          btnBg: 'bg-[#0055c9] hover:bg-blue-700 text-white',
          border: 'border-blue-200',
          badgeText: 'Thông báo học vụ',
          badgeBg: 'bg-blue-50 text-[#0055c9] border-blue-200',
        };
    }
  };

  // Biến lưu cấu hình giao diện (icon, màu sắc, nhãn) đã chọn để áp dụng cho hộp thoại hiện tại
  const theme = getTheme();

  return createPortal(
    <div className="fixed inset-0 bg-[#022448]/60 backdrop-blur-sm flex items-center justify-center z-[99999] p-4 animate-fade-in">
      <div className={`bg-white rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl border ${theme.border} text-[#022448] space-y-5 animate-scale-up relative`}>
        {/* Close icon top right */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-[#022448] p-1.5 rounded-full hover:bg-slate-100 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Header with Icon */}
        <div className="flex flex-col items-center text-center space-y-3 pt-2">
          <div className={`w-16 h-16 rounded-2xl ${theme.iconBg} border flex items-center justify-center shadow-md animate-bounce-subtle`}>
            {theme.icon}
          </div>

          <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${theme.badgeBg}`}>
            {theme.badgeText}
          </span>

          <h3 className="text-lg font-black text-[#022448] tracking-tight">{title}</h3>
        </div>

        {/* Body Message */}
        <div className="text-center space-y-2 bg-[#f8fafc] p-4 rounded-2xl border border-slate-100">
          <p className="text-xs sm:text-sm font-bold text-slate-700 leading-relaxed whitespace-pre-line">
            {message}
          </p>
          {subMessage && (
            <p className="text-[11px] font-medium text-slate-500 leading-normal whitespace-pre-line">
              {subMessage}
            </p>
          )}
        </div>

        {/* Action Button */}
        <div className="pt-2">
          <button
            onClick={onClose}
            className={`w-full py-3 px-4 rounded-xl font-bold text-xs tracking-wide shadow-md transition-all ${theme.btnBg}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default NotificationModal;
