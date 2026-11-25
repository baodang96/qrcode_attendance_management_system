import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

// Định nghĩa kiểu dữ liệu đầu vào (props) cho component bảo vệ tuyến đường truy cập
interface ProtectedRouteProps {
  // Nội dung giao diện con sẽ được hiển thị nếu người dùng vượt qua kiểm tra xác thực và phân quyền
  children: React.ReactNode;
  // Danh sách các vai trò (roles) được phép truy cập tuyến đường này (tùy chọn)
  allowedRoles?: string[];
}

/**
 * Component bảo vệ tuyến đường (Route Guard) dựa trên trạng thái đăng nhập và vai trò người dùng.
 * Cách hoạt động:
 * - Truy xuất thông tin `user`, trạng thái `isAuthenticated` và cờ `isLoading` từ ngữ cảnh xác thực `useAuth()`.
 * - Nếu hệ thống đang khôi phục phiên đăng nhập (`isLoading === true`), hiển thị màn hình chờ "Loading...".
 * - Nếu người dùng chưa đăng nhập (`!isAuthenticated`), tự động chuyển hướng về trang `/login`.
 * - Nếu tuyến đường có giới hạn `allowedRoles` mà vai trò của `user` không nằm trong danh sách cho phép, chuyển hướng về trang chủ `/`.
 * - Nếu thỏa mãn toàn bộ điều kiện, kết xuất trực tiếp các phần tử con `children`.
 *
 * @author baodang96
 */
export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  // Trích xuất thông tin người dùng hiện tại, trạng thái đã xác thực và trạng thái đang tải phiên từ AuthContext
  const { user, isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface-950">
        <div className="animate-pulse-soft text-primary-400 text-lg">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
