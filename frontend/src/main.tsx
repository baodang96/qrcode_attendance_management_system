/**
 * Điểm khởi chạy chính (Entry Point) của ứng dụng Frontend React.
 * Thực hiện nạp CSS toàn cục và gắn cây giao diện gốc <App /> vào phần tử DOM #root.
 * Tác giả: baodang96
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// Khởi tạo React Root tại thẻ HTML có id="root" và kết xuất toàn bộ ứng dụng trong chế độ kiểm tra nghiêm ngặt StrictMode (Tác giả: baodang96)
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
