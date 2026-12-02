/**
 * Thành phần gốc điều phối hệ thống định tuyến (Routing), phân quyền truy cập theo vai trò
 * và khung bố cục giao diện chung cho toàn bộ ứng dụng điểm danh QR.
 * Tác giả: baodang96
 */
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import SessionsPage from './pages/SessionsPage';
import ScanPage from './pages/ScanPage';
import AttendancePage from './pages/AttendancePage';
import ReportsPage from './pages/ReportsPage';
import SessionDetailPage from './pages/SessionDetailPage';
import UsersPage from './pages/UsersPage';
import ProfilePage from './pages/ProfilePage';
import ImportReviewPage from './pages/ImportReviewPage';
import ClassStudentsPage from './pages/ClassStudentsPage';
import ClassManagementPage from './pages/ClassManagementPage';
import BulkClassImportPage from './pages/BulkClassImportPage';
import ScoreManagementPage from './pages/ScoreManagementPage';
import StudentScorePage from './pages/StudentScorePage';
import NotificationsPage from './pages/NotificationsPage';
import ChatPage from './pages/ChatPage';
import AiAssistantWidget from './components/AiAssistantWidget';

/**
 * Component định nghĩa danh sách các tuyến đường (Routes) của ứng dụng.
 * Cách hoạt động: Lấy trạng thái xác thực `isAuthenticated` và cờ chờ `isLoading` từ `useAuth()`;
 * nếu đang khôi phục phiên đăng nhập thì hiển thị màn hình chờ, ngược lại ánh xạ từng đường dẫn URL
 * tới trang chức năng tương ứng được bảo vệ bởi `ProtectedRoute` theo vai trò (STUDENT, LECTURER, ADMIN).
 * @author baodang96
 */
function AppRoutes() {
  // Trích xuất trạng thái đã đăng nhập (isAuthenticated) và trạng thái đang kiểm tra phiên lưu trữ (isLoading) từ ngữ cảnh xác thực
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f0f4fc]">
        <div className="animate-pulse-soft text-[#0055c9] text-lg font-bold">
          Đang tải...
        </div>
      </div>
    );
  }

  return (
    <Routes>
      {/* Tuyến đường đăng nhập: nếu người dùng đã xác thực thì chuyển hướng thẳng về trang chủ */}
      <Route path="/login" element={
        isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />
      } />
      {/* Trang bảng điều khiển tổng quan dành cho mọi người dùng đã đăng nhập */}
      <Route path="/" element={
        <ProtectedRoute>
          <Layout><Dashboard /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang quản lý danh sách lớp học phần dành cho Giảng viên và Quản trị viên */}
      <Route path="/classes" element={
        <ProtectedRoute allowedRoles={['LECTURER', 'ADMIN']}>
          <Layout><ClassManagementPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang nhập hàng loạt danh sách lớp học phần dành riêng cho Quản trị viên */}
      <Route path="/classes/bulk-import" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <Layout><BulkClassImportPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang phê duyệt yêu cầu nhập danh sách sinh viên dành riêng cho Quản trị viên */}
      <Route path="/import-review" element={
        <ProtectedRoute allowedRoles={['ADMIN']}>
          <Layout><ImportReviewPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang quản lý danh sách sinh viên của một lớp học phần cụ thể theo classGroupId */}
      <Route path="/classes/:classGroupId/students" element={
        <ProtectedRoute allowedRoles={['LECTURER', 'ADMIN']}>
          <Layout><ClassStudentsPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang quản lý bảng điểm quá trình/chuyên cần của một lớp học phần cụ thể */}
      <Route path="/classes/:classGroupId/scores" element={
        <ProtectedRoute allowedRoles={['LECTURER', 'ADMIN']}>
          <Layout><ScoreManagementPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang tra cứu điểm số cá nhân dành riêng cho Sinh viên */}
      <Route path="/scores" element={
        <ProtectedRoute allowedRoles={['STUDENT']}>
          <Layout><StudentScorePage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang xem và cập nhật thông tin hồ sơ cá nhân của người dùng hiện tại */}
      <Route path="/profile" element={
        <ProtectedRoute>
          <Layout><ProfilePage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang tạo và quản lý các phiên điểm danh QR dành cho Giảng viên và Quản trị viên */}
      <Route path="/sessions" element={
        <ProtectedRoute allowedRoles={['LECTURER', 'ADMIN']}>
          <Layout><SessionsPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang xem chi tiết kết quả điểm danh theo thời gian thực của một phiên học cụ thể */}
      <Route path="/sessions/:sessionId/attendance" element={
        <ProtectedRoute allowedRoles={['LECTURER', 'ADMIN']}>
          <Layout><SessionDetailPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang mở camera quét mã QR điểm danh dành riêng cho Sinh viên */}
      <Route path="/scan" element={
        <ProtectedRoute allowedRoles={['STUDENT']}>
          <Layout><ScanPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang xem lịch sử điểm danh cá nhân của Sinh viên */}
      <Route path="/attendance" element={
        <ProtectedRoute allowedRoles={['STUDENT']}>
          <Layout><AttendancePage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang thống kê và xuất báo cáo chuyên cần dành cho Giảng viên và Quản trị viên */}
      <Route path="/reports" element={
        <ProtectedRoute allowedRoles={['LECTURER', 'ADMIN']}>
          <Layout><ReportsPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang hiển thị danh sách thông báo hệ thống cho người dùng */}
      <Route path="/notifications" element={
        <ProtectedRoute>
          <Layout><NotificationsPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang nhắn tin trao đổi trực tiếp giữa Sinh viên và Giảng viên */}
      <Route path="/messages" element={
        <ProtectedRoute allowedRoles={['STUDENT', 'LECTURER']}>
          <Layout><ChatPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Trang quản trị tài khoản người dùng dành cho Quản trị viên và Giảng viên */}
      <Route path="/users" element={
        <ProtectedRoute allowedRoles={['ADMIN', 'LECTURER']}>
          <Layout><UsersPage /></Layout>
        </ProtectedRoute>
      } />
      {/* Tuyến đường dự phòng: tự động điều hướng mọi đường dẫn không tồn tại về trang chủ */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

/**
 * Component khung bố cục giao diện chung bao bọc các trang sau khi đăng nhập.
 * Cách hoạt động: Nhận thuộc tính `children` là nội dung của trang con, hiển thị thanh điều hướng
 * `<Navbar />` cố định phía trên và vùng nội dung chính `<main>` bên dưới trên nền màu sáng chuẩn.
 * @author baodang96
 */
function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#f0f4fc]">
      <Navbar />
      <main>{children}</main>
      <AiAssistantWidget />
    </div>
  );
}

/**
 * Component gốc của ứng dụng React.
 * Cách hoạt động: Bọc toàn bộ cây component trong `<BrowserRouter>` để kích hoạt định tuyến phía client
 * và `<AuthProvider>` để chia sẻ trạng thái xác thực người dùng xuống `<AppRoutes />`.
 * @author baodang96
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
