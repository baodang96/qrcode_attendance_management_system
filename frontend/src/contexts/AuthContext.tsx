/**
 * Quản lý ngữ cảnh xác thực người dùng (Authentication Context) trên toàn ứng dụng,
 * bao gồm lưu trữ thông tin tài khoản hiện tại, đăng nhập, đăng xuất và cập nhật hồ sơ.
 * Tác giả: baodang96
 */
import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authService, UserInfo } from '../services/authService';

// Cấu trúc dữ liệu và các phương thức được cung cấp bởi AuthContext cho các component con
interface AuthContextType {
  // Đối tượng chứa thông tin chi tiết của người dùng đang đăng nhập (null nếu chưa đăng nhập)
  user: UserInfo | null;
  // Cờ boolean cho biết người dùng hiện đã được xác thực hợp lệ hay chưa
  isAuthenticated: boolean;
  // Cờ boolean biểu thị trạng thái đang kiểm tra và khôi phục phiên đăng nhập ban đầu
  isLoading: boolean;
  // Hàm thực hiện xác thực đăng nhập bằng email và mật khẩu
  login: (email: string, password: string) => Promise<void>;
  // Hàm thực hiện đăng xuất và xóa thông tin phiên hiện tại
  logout: () => void;
  // Hàm cập nhật một phần thông tin hồ sơ người dùng đang đăng nhập vào state và bộ nhớ cục bộ
  updateUser: (updatedData: Partial<UserInfo>) => void;
}

// Khởi tạo đối tượng Context lưu trữ dữ liệu xác thực với giá trị mặc định là undefined
const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Component Provider bao bọc ứng dụng để quản lý và phân phối trạng thái xác thực người dùng.
 * Cách hoạt động: Khởi tạo state `user` và `isLoading`, tự động khôi phục phiên đăng nhập hợp lệ từ
 * `localStorage` khi ứng dụng vừa tải thông qua `useEffect`, đồng thời cung cấp các hàm `login`,
 * `logout`, `updateUser` qua `AuthContext.Provider` cho toàn bộ cây component con `children`.
 * @author baodang96
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  // State lưu trữ thông tin người dùng hiện tại sau khi đăng nhập hoặc khôi phục phiên
  const [user, setUser] = useState<UserInfo | null>(null);
  // State đánh dấu quá trình đọc và kiểm tra phiên đăng nhập từ bộ nhớ trình duyệt đang diễn ra
  const [isLoading, setIsLoading] = useState(true);

  // Hook chạy một lần duy nhất khi component được gắn vào DOM để khôi phục trạng thái đăng nhập cũ
  useEffect(() => {
    // Biến lưu thông tin người dùng đã lưu trước đó trong localStorage (nếu có)
    const savedUser = authService.getUser();
    if (savedUser && authService.isAuthenticated()) {
      setUser(savedUser);
    }
    setIsLoading(false);
  }, []);

  /**
   * Hàm xử lý đăng nhập tài khoản người dùng.
   * Cách hoạt động: Nhận `email` và `password`, gọi API `authService.login` để lấy JWT token và thông tin tài khoản,
   * sau đó chuẩn hóa các trường dữ liệu (bổ sung giá trị mặc định cho giới tính, mã sinh viên, trạng thái...)
   * và cập nhật vào state `user`.
   * @author baodang96
   */
  const login = async (email: string, password: string) => {
    // Biến lưu kết quả phản hồi từ API đăng nhập (bao gồm token và dữ liệu hồ sơ người dùng)
    const response = await authService.login({ email, password });
    setUser({
      id: response.userId,
      name: response.name,
      email: response.email,
      role: response.role,
      gender: response.gender || 'Nam',
      phone: response.phone || '',
      dob: response.dob || '',
      classGroupId: response.classGroupId || '',
      classGroupName: response.classGroupName || '',
      departmentId: response.departmentId || '',
      departmentCode: response.departmentCode || '',
      departmentName: response.departmentName || '',
      studentCode: response.studentCode || (response.email ? response.email.split('@')[0] : response.userId),
      status: response.status !== false,
    });
  };

  /**
   * Hàm xử lý đăng xuất người dùng khỏi hệ thống.
   * Cách hoạt động: Gọi `authService.logout()` để xóa JWT token cùng thông tin lưu trong `localStorage`,
   * sau đó đặt lại state `user` về `null` để giao diện chuyển về trạng thái chưa đăng nhập.
   * @author baodang96
   */
  const logout = () => {
    authService.logout();
    setUser(null);
  };

  /**
   * Hàm cập nhật cục bộ thông tin người dùng hiện tại sau khi chỉnh sửa hồ sơ cá nhân.
   * Cách hoạt động: Nhận đối tượng `updatedData` chứa các thuộc tính vừa thay đổi, hợp nhất với dữ liệu
   * `prev` hiện có trong state `user`, ghi đè bản ghi mới vào `localStorage` và trả về state đã cập nhật.
   * @author baodang96
   */
  const updateUser = (updatedData: Partial<UserInfo>) => {
    setUser((prev) => {
      if (!prev) return null;
      // Biến lưu đối tượng thông tin người dùng mới sau khi gộp dữ liệu cũ với các trường được cập nhật
      const updated = { ...prev, ...updatedData };
      localStorage.setItem('user', JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated: !!user,
      isLoading,
      login,
      logout,
      updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

/**
 * Custom hook tiện ích giúp các component con truy cập nhanh trạng thái và các hàm trong `AuthContext`.
 * Cách hoạt động: Đọc giá trị ngữ cảnh bằng `useContext(AuthContext)`, kiểm tra nếu bị gọi bên ngoài
 * `<AuthProvider>` thì ném ngoại lệ cảnh báo lập trình viên, ngược lại trả về đối tượng `AuthContextType`.
 * @author baodang96
 */
export function useAuth() {
  // Biến lấy dữ liệu ngữ cảnh xác thực hiện tại từ AuthContext
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
