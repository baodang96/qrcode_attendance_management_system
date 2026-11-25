/**
 * Cấu hình giao diện, bảng màu thương hiệu IUH, kiểu chữ và hiệu ứng chuyển động cho Tailwind CSS.
 * Tác giả: baodang96
 * @type {import('tailwindcss').Config}
 */
export default {
  // Danh sách đường dẫn các tệp HTML và mã nguồn để Tailwind quét và tạo CSS tương ứng
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  // Cấu hình hệ thống thiết kế giao diện (Design System)
  theme: {
    // Mở rộng thêm các thuộc tính tùy chỉnh bên cạnh bộ mặc định của Tailwind
    extend: {
      // Định nghĩa các bảng màu chủ đạo của hệ thống điểm danh QR IUH
      colors: {
        // Dải màu xanh dương thương hiệu Trường Đại học Công nghiệp TP.HCM (IUH) từ nhạt (50) đến đậm (900)
        iuh: {
          // Màu nền xanh cực nhạt dùng cho nền trang và vùng hover nhẹ
          50: '#f0f4fc',
          // Màu xanh nhạt dùng cho đường viền thẻ và nền phụ
          100: '#e1ebfa',
          // Màu xanh nhạt vừa dùng cho thanh cuộn và viền ô nhập liệu
          200: '#c5d8f7',
          // Màu xanh trung tính sáng dùng cho viền thẻ khi di chuột qua
          300: '#99bdf1',
          // Màu xanh tươi dùng cho các biểu tượng và điểm nhấn phụ
          400: '#6499e7',
          // Màu xanh dương chuẩn thương hiệu IUH dùng cho nút bấm chính
          500: '#0055c9',
          // Màu xanh dương đậm dùng cho trạng thái hover của nút chính
          600: '#00419e',
          // Màu xanh lam sẫm dùng cho văn bản được bôi chọn hoặc tiêu đề phụ
          700: '#003482',
          // Màu xanh navy đậm dùng cho chữ chính và nền thẻ navy
          800: '#022448',
          // Màu xanh đen sẫm nhất dùng cho viền tối và nền tương phản cao
          900: '#07182e',
        },
        // Bảng màu ngữ nghĩa được trích xuất trực tiếp từ bản thiết kế Figma của dự án
        figma: {
          // Màu xanh navy chủ đạo theo thiết kế Figma
          navy: '#022448',
          // Màu chữ nội dung chính trên nền sáng
          text: '#022448',
          // Màu chữ mô tả phụ cấp hai
          subtext: '#43474e',
          // Màu chữ xám nhạt cho chú thích hoặc trạng thái vô hiệu
          muted: '#64748b',
          // Màu nền tổng thể của các trang giao diện
          bg: '#f0f4fc',
          // Màu nền trắng tinh cho các khối thẻ (Card)
          card: '#ffffff',
          // Màu nền xanh nhạt cho các thẻ thông tin nổi bật
          cardBlue: '#e8f0fe',
          // Màu xanh ngọc lục bảo biểu thị trạng thái hợp lệ / thành công / đang hoạt động
          emerald: '#10b981',
          // Màu nền xanh ngọc nhạt dùng cho huy hiệu (badge) trạng thái tích cực
          emeraldBg: '#d1fae5',
          // Màu chữ xanh ngọc đậm hiển thị trên nền emeraldBg
          emeraldDark: '#065f46',
          // Màu đỏ đậm biểu thị trạng thái lỗi, hết hạn hoặc nguy hiểm
          rose: '#ba1a1a',
          // Màu nền đỏ hồng nhạt dùng cho huy hiệu cảnh báo lỗi / vắng mặt
          roseBg: '#ffdad6',
          // Màu vàng hổ phách biểu thị trạng thái cảnh báo hoặc nghi vấn
          amber: '#f59e0b',
        },
        // Dải màu chính (primary) đồng bộ với tông màu thương hiệu để tái sử dụng trong các component chung
        primary: {
          // Sắc độ chính mức 50 (rất sáng)
          50: '#f0f4fc',
          // Sắc độ chính mức 100
          100: '#e1ebfa',
          // Sắc độ chính mức 200
          200: '#c5d8f7',
          // Sắc độ chính mức 300
          300: '#99bdf1',
          // Sắc độ chính mức 400
          400: '#6499e7',
          // Sắc độ chính mức 500 (màu chuẩn)
          500: '#0055c9',
          // Sắc độ chính mức 600 (hover)
          600: '#00419e',
          // Sắc độ chính mức 700 (navy đậm)
          700: '#022448',
        }
      },
      // Cấu hình các nhóm phông chữ ưu tiên hiển thị tiếng Việt rõ nét
      fontFamily: {
        // Phông chữ không chân mặc định cho nội dung văn bản thông thường
        sans: ['"Be Vietnam Pro"', 'Inter', 'system-ui', 'sans-serif'],
        // Phông chữ dành riêng cho tiêu đề lớn và các con số thống kê
        display: ['"Be Vietnam Pro"', 'Inter', 'sans-serif'],
        // Phông chữ đơn cách dùng để hiển thị mã sinh viên, mã lớp, token QR và thời gian
        mono: ['"JetBrains Mono"', '"Liberation Mono"', 'monospace'],
      },
      // Cấu hình hiệu ứng đổ bóng mềm mại mang sắc xanh thương hiệu cho các thẻ giao diện
      boxShadow: {
        // Đổ bóng nhẹ mặc định cho các khối thẻ trắng
        'card': '0 4px 20px 0 rgba(0, 85, 201, 0.06)',
        // Đổ bóng sâu hơn khi người dùng di chuột lên thẻ tương tác
        'card-hover': '0 8px 30px 0 rgba(0, 85, 201, 0.12)',
      },
      // Định nghĩa tên các lớp tiện ích hoạt ảnh (animation) sử dụng trong giao diện
      animation: {
        // Hiệu ứng hiện dần mượt mà trong 0.4 giây
        'fade-in': 'fadeIn 0.4s ease-out',
        // Hiệu ứng trượt nhẹ từ dưới lên kết hợp hiện dần cho modal/thẻ
        'slide-up': 'slideUp 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
        // Hiệu ứng nhấp nháy độ mờ nhẹ lặp vô hạn cho trạng thái đang tải hoặc phiên đang mở
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite',
        // Hiệu ứng tia quét chạy dọc khung camera khi quét mã QR
        'scan-line': 'scanLine 2s linear infinite',
      },
      // Khai báo chi tiết các khung hình chuyển động (keyframes) cho từng animation ở trên
      keyframes: {
        // Khung hình chuyển đổi độ trong suốt từ ẩn hoàn toàn sang hiện rõ
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        // Khung hình dịch chuyển phần tử từ vị trí thấp hơn 16px về vị trí chuẩn
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        // Khung hình làm dịu độ hiển thị xuống 60% ở giữa chu kỳ rồi quay lại 100%
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        // Khung hình di chuyển thanh tia quét từ đỉnh (0%) xuống đáy (100%) khung quét QR
        scanLine: {
          '0%': { top: '0%' },
          '100%': { top: '100%' },
        }
      },
    },
  },
  // Mảng chứa các plugin mở rộng của Tailwind CSS (hiện không sử dụng thêm plugin ngoài)
  plugins: [],
}
