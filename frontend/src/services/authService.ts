/**
 * Dịch vụ xác thực người dùng (Authentication Service) quản lý đăng nhập, đăng xuất,
 * lưu trữ JWT token và truy xuất thông tin tài khoản người dùng hiện tại.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu yêu cầu đăng nhập gửi lên Backend.
 * @author baodang96
 */
export interface LoginRequest {
  // Địa chỉ email tài khoản dùng để đăng nhập
  email: string;
  // Mật khẩu đăng nhập của người dùng
  password: string;
}

/**
 * Cấu trúc dữ liệu phản hồi từ Backend sau khi đăng nhập thành công.
 * @author baodang96
 */
export interface LoginResponse {
  // Chuỗi JWT access token dùng để xác thực các yêu cầu API tiếp theo
  accessToken: string;
  // Chuỗi Refresh Token dùng để gia hạn Access Token khi hết hạn
  refreshToken?: string;
  // Mã định danh duy nhất của người dùng trong hệ thống
  userId: string;
  // Họ và tên hiển thị của người dùng
  name: string;
  // Địa chỉ email của người dùng
  email: string;
  // Vai trò phân quyền của người dùng trong hệ thống (ví dụ: ADMIN, LECTURER, STUDENT)
  role: string;
  // Giới tính của người dùng (tùy chọn)
  gender?: string;
  // Số điện thoại liên hệ của người dùng (tùy chọn)
  phone?: string;
  // Ngày tháng năm sinh của người dùng (tùy chọn)
  dob?: string;
  // Mã định danh lớp danh nghĩa hoặc nhóm lớp trực thuộc của sinh viên (tùy chọn)
  classGroupId?: string;
  // Tên lớp danh nghĩa hoặc nhóm lớp trực thuộc của sinh viên (tùy chọn)
  classGroupName?: string;
  // Mã định danh khoa quản lý giảng viên hoặc sinh viên (tùy chọn)
  departmentId?: string;
  // Mã viết tắt khoa quản lý giảng viên hoặc sinh viên (tùy chọn)
  departmentCode?: string;
  // Tên khoa quản lý giảng viên hoặc sinh viên (tùy chọn)
  departmentName?: string;
  // Mã số sinh viên (MSSV) hiển thị trên hồ sơ (tùy chọn)
  studentCode?: string;
  // Trạng thái kích hoạt hoạt động của tài khoản người dùng (true: đang hoạt động, false: bị khóa)
  status?: boolean;
}

/**
 * Cấu trúc dữ liệu thông tin hồ sơ người dùng lưu trữ ở phía client và trả về từ API `/users/me`.
 * @author baodang96
 */
export interface UserInfo {
  // Mã định danh duy nhất của người dùng
  id: string;
  // Họ và tên đầy đủ của người dùng
  name: string;
  // Địa chỉ email của người dùng
  email: string;
  // Vai trò của người dùng trong hệ thống
  role: string;
  // Giới tính của người dùng (tùy chọn)
  gender?: string;
  // Số điện thoại liên lạc của người dùng (tùy chọn)
  phone?: string;
  // Ngày sinh của người dùng (tùy chọn)
  dob?: string;
  // Mã lớp học / lớp danh nghĩa của người dùng (tùy chọn)
  classGroupId?: string;
  // Tên lớp học / lớp danh nghĩa của người dùng (tùy chọn)
  classGroupName?: string;
  // Mã định danh khoa trực thuộc của người dùng (tùy chọn)
  departmentId?: string;
  // Mã viết tắt khoa trực thuộc của người dùng (tùy chọn)
  departmentCode?: string;
  // Tên khoa trực thuộc của người dùng (tùy chọn)
  departmentName?: string;
  // Mã số sinh viên hoặc mã định danh cá nhân (tùy chọn)
  studentCode?: string;
  // Cờ trạng thái tài khoản có đang hoạt động hay không (tùy chọn)
  status?: boolean;
}

// Đối tượng dịch vụ chứa các phương thức xử lý nghiệp vụ xác thực và quản lý phiên đăng nhập cục bộ
export const authService = {
  /**
   * Thực hiện đăng nhập người dùng với thông tin email và mật khẩu.
   * Cách hoạt động: Nhận đối tượng `request` kiểu `LoginRequest`, gọi API POST `/auth/login`;
   * khi nhận được phản hồi thành công, lưu `accessToken` vào `localStorage`, chuẩn hóa các trường thông tin cá nhân
   * (điền giá trị mặc định cho giới tính, SĐT, ngày sinh, lớp, khoa, tự suy xuất `studentCode` nếu thiếu, chuẩn hóa cờ `status`)
   * rồi lưu chuỗi JSON thông tin người dùng vào khóa `user` trong `localStorage`, cuối cùng trả về đối tượng `LoginResponse`.
   * @author baodang96
   */
  async login(request: LoginRequest): Promise<LoginResponse> {
    // Biến cục bộ lưu toàn bộ phản hồi HTTP trả về từ endpoint đăng nhập
    const response = await api.post<LoginResponse>('/auth/login', request);
    // Biến cục bộ trích xuất dữ liệu payload kết quả đăng nhập từ phản hồi HTTP
    const data = response.data;
    localStorage.setItem('accessToken', data.accessToken);
    if (data.refreshToken) {
      localStorage.setItem('refreshToken', data.refreshToken);
    }
    localStorage.setItem('user', JSON.stringify({
      id: data.userId,
      name: data.name,
      email: data.email,
      role: data.role,
      gender: data.gender || 'Nam',
      phone: data.phone || '',
      dob: data.dob || '',
      classGroupId: data.classGroupId || '',
      classGroupName: data.classGroupName || '',
      departmentId: data.departmentId || '',
      departmentCode: data.departmentCode || '',
      departmentName: data.departmentName || '',
      studentCode: data.studentCode || (data.email ? data.email.split('@')[0] : data.userId),
      status: data.status !== false,
    }));
    return data;
  },

  /**
   * Đăng xuất người dùng hiện tại khỏi ứng dụng ở phía trình duyệt.
   * Cách hoạt động: Không nhận tham số đầu vào, thực hiện xóa khóa `accessToken` và khóa `user` khỏi `localStorage`
   * để hủy phiên xác thực cục bộ và không trả về giá trị.
   * @author baodang96
   */
  logout(): void {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      api.post('/auth/logout', { refreshToken }).catch(() => {});
    }
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
  },

  /**
   * Đọc chuỗi JWT access token hiện đang lưu trữ trong trình duyệt.
   * Cách hoạt động: Truy xuất trực tiếp khóa `accessToken` từ `localStorage` và trả về chuỗi token (hoặc `null` nếu chưa đăng nhập).
   * @author baodang96
   */
  getToken(): string | null {
    return localStorage.getItem('accessToken');
  },

  /**
   * Đọc và giải mã thông tin người dùng đang đăng nhập từ bộ nhớ cục bộ `localStorage`.
   * Cách hoạt động: Đọc chuỗi JSON từ khóa `user` trong `localStorage`; nếu rỗng thì trả về `null`,
   * nếu có dữ liệu thì dùng `JSON.parse` chuyển thành đối tượng `UserInfo` (bắt ngoại lệ trả về `null` nếu dữ liệu JSON bị hỏng).
   * @author baodang96
   */
  getUser(): UserInfo | null {
    // Biến cục bộ lưu chuỗi JSON thô chứa thông tin người dùng đọc từ localStorage
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  /**
   * Kiểm tra xem người dùng hiện tại đã có phiên đăng nhập hợp lệ (tồn tại token) hay chưa.
   * Cách hoạt động: Gọi `this.getToken()` và ép kiểu sang boolean (`!!`) để trả về `true` nếu có token, ngược lại trả về `false`.
   * @author baodang96
   */
  isAuthenticated(): boolean {
    return !!this.getToken();
  },

  /**
   * Truy vấn thông tin hồ sơ mới nhất của người dùng đang đăng nhập trực tiếp từ Backend API.
   * Cách hoạt động: Gửi request GET tới endpoint `/users/me` (kèm JWT token qua interceptor)
   * và trả về đối tượng `UserInfo` từ dữ liệu phản hồi của server.
   * @author baodang96
   */
  async getCurrentUser(): Promise<UserInfo> {
    // Biến cục bộ lưu phản hồi HTTP từ API lấy thông tin cá nhân người dùng hiện tại
    const response = await api.get<UserInfo>('/users/me');
    return response.data;
  },
};
