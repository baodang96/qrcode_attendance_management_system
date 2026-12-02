/**
 * File cấu hình công cụ build và máy chủ phát triển Vite cho dự án Frontend React.
 * Tác giả: baodang96
 */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';

// Khởi tạo và xuất cấu hình Vite hỗ trợ React, HTTPS nội bộ (cần thiết để mở camera quét QR trên mạng LAN) và proxy tới Backend
export default defineConfig({
  // Danh sách các plugin tích hợp vào quá trình chạy dev và đóng gói của Vite
  plugins: [
    // Kích hoạt hỗ trợ biên dịch JSX/TSX và Fast Refresh cho React
    react(),
    // Kích hoạt chứng chỉ HTTPS tự ký để trình duyệt cấp quyền truy cập Camera/GPS trên các thiết bị cùng mạng LAN
    basicSsl() // Tự động tạo chứng chỉ SSL cho localhost và IP mạng LAN
  ],
  // Cấu hình máy chủ phát triển (Development Server khi chạy npm run dev)
  server: {
    // Cho phép lắng nghe trên tất cả địa chỉ IP mạng nội bộ (0.0.0.0) thay vì chỉ localhost
    host: true,
    // Cổng mặc định phục vụ giao diện trong quá trình phát triển
    port: 5173,
    // Cấu hình chuyển tiếp yêu cầu API và WebSocket sang máy chủ Spring Boot để tránh lỗi CORS
    proxy: {
      // Chuyển tiếp mọi đường dẫn bắt đầu bằng /api sang cổng 8386 của Backend local
      '/api': {
        // Địa chỉ máy chủ Backend đang chạy ở môi trường phát triển
        target: 'http://localhost:8386',
        // Thay đổi header Origin của request khớp với URL đích
        changeOrigin: true,
        // Bỏ qua kiểm tra chứng chỉ SSL nghiêm ngặt khi chuyển tiếp nội bộ
        secure: false,
      },
      // Chuyển tiếp các kết nối thời gian thực bắt đầu bằng /ws sang Backend local
      '/ws': {
        // Địa chỉ máy chủ Backend xử lý WebSocket
        target: 'http://localhost:8386',
        // Đồng bộ header Origin theo máy chủ đích
        changeOrigin: true,
        // Bật chế độ hỗ trợ nâng cấp giao thức WebSocket
        ws: true,
      },
    },
  },
  // Cấu hình máy chủ xem trước bản build sản phẩm (Preview Server khi chạy npm run preview)
  preview: {
    // Cho phép truy cập bản preview từ các thiết bị khác trong cùng mạng LAN
    host: true,
    // Cổng chạy máy chủ preview đồng bộ với cổng dev
    port: 5173,
    // Cấu hình proxy cho môi trường preview tương tự môi trường dev
    proxy: {
      // Proxy các yêu cầu REST API về Backend local cổng 8386
      '/api': {
        // Địa chỉ đích của dịch vụ Backend
        target: 'http://localhost:8386',
        // Đổi Origin header tương thích với Backend
        changeOrigin: true,
        // Cho phép kết nối không yêu cầu xác thực SSL phía đích
        secure: false,
      },
      // Proxy kết nối WebSocket trong chế độ preview về Backend local
      '/ws': {
        // Địa chỉ đích xử lý kênh giao tiếp WebSocket
        target: 'http://localhost:8386',
        // Đổi Origin header tương thích với máy chủ đích
        changeOrigin: true,
        // Kích hoạt chuyển tiếp gói tin WebSocket
        ws: true,
      },
    },
  },
});
