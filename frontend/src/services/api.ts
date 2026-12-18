/**
 * Cấu hình Axios instance dùng chung cho toàn bộ các yêu cầu gọi REST API từ phía Frontend.
 * Tự động đính kèm JWT token vào header và xử lý lỗi hết hạn phiên đăng nhập (401).
 * @author baodang96
 */
import axios from 'axios';

// Use relative path '/api' by default so requests go through Vite reverse proxy (or Nginx)
// to prevent Mixed Content errors when the frontend is served over HTTPS.
// Biến lưu đường dẫn gốc của Backend API, lấy từ biến môi trường VITE_API_BASE_URL hoặc mặc định là '/api' để đi qua reverse proxy
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

// Biến khởi tạo đối tượng Axios client dùng chung với URL gốc và các HTTP headers mặc định cho toàn ứng dụng
const api = axios.create({
  // Thuộc tính cấu hình địa chỉ URL nền cho mọi yêu cầu HTTP gửi từ instance này
  baseURL: API_BASE_URL,
  // Thuộc tính cấu hình các tiêu đề HTTP mặc định (định dạng dữ liệu JSON và cờ bỏ qua trang cảnh báo của ngrok)
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

// Add JWT token to every request
/**
 * Bộ đón chặn yêu cầu (Request Interceptor) can thiệp trước khi mỗi request HTTP được gửi lên server.
 * Cách hoạt động: Nhận đối tượng cấu hình `config` của request, đọc chuỗi JWT `accessToken` từ `localStorage`;
 * nếu tồn tại token thì gắn vào header `Authorization` theo chuẩn `Bearer <token>`, sau đó trả về `config` để tiếp tục gửi request.
 * @author baodang96
 */
api.interceptors.request.use((config) => {
  // Biến cục bộ lấy chuỗi JWT access token của người dùng đang lưu trong localStorage của trình duyệt
  const token = localStorage.getItem('accessToken');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses by redirecting to login
/**
 * Bộ đón chặn phản hồi (Response Interceptor) xử lý kết quả trả về hoặc lỗi từ phía Backend API.
 * Cách hoạt động:
 * - Hàm callback thành công nhận đối tượng `response` từ server và trả về nguyên vẹn cho nơi gọi.
 * - Hàm callback lỗi nhận đối tượng `error`, kiểm tra nếu mã trạng thái HTTP là 401 (Unauthorized - chưa xác thực hoặc token hết hạn)
 *   thì xóa `accessToken` cùng thông tin `user` khỏi `localStorage`, điều hướng trình duyệt về trang `/login`,
 *   và trả về `Promise.reject(error)` để thông báo lỗi cho luồng gọi API.
 * @author baodang96
 */
let refreshPromise: Promise<string> | null = null;

function clearAuthSessionAndRedirect() {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  if (window.location.pathname !== '/login') {
    window.location.href = '/login';
  }
}

api.interceptors.response.use(
  /**
   * Hàm xử lý phản hồi thành công từ server: nhận `response` đầu vào và trả tiếp nguyên đối tượng `response`.
   * @author baodang96
   */
  (response) => response,
  /**
   * Hàm xử lý lỗi phản hồi từ server: khi gặp HTTP 401 (Access Token hết hạn),
   * tự động gọi `/auth/refresh` bằng Refresh Token để gia hạn Access Token và retry request ban đầu.
   * Nếu Refresh Token hết hạn hoặc bị thu hồi thì xóa phiên cục bộ và chuyển hướng về `/login`.
   * @author baodang96
   */
  async (error) => {
    const originalRequest = error.config as any;
    const reqUrl = String(originalRequest?.url || '');

    if (error.response?.status === 401) {
      if (reqUrl.includes('/auth/login')) {
        return Promise.reject(error);
      }

      if (!originalRequest || originalRequest._retry || reqUrl.includes('/auth/refresh') || reqUrl.includes('/auth/logout')) {
        clearAuthSessionAndRedirect();
        return Promise.reject(error);
      }

      const storedRefreshToken = localStorage.getItem('refreshToken');
      if (!storedRefreshToken) {
        clearAuthSessionAndRedirect();
        return Promise.reject(error);
      }

      originalRequest._retry = true;
      if (!refreshPromise) {
        refreshPromise = axios
          .post(
            `${API_BASE_URL}/auth/refresh`,
            { refreshToken: storedRefreshToken },
            {
              headers: {
                'Content-Type': 'application/json',
                'ngrok-skip-browser-warning': 'true',
              },
            }
          )
          .then((res) => {
            const data = res.data;
            localStorage.setItem('accessToken', data.accessToken);
            if (data.refreshToken) {
              localStorage.setItem('refreshToken', data.refreshToken);
            }
            return data.accessToken as string;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      try {
        const newAccessToken = await refreshPromise;
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        clearAuthSessionAndRedirect();
        return Promise.reject(refreshError);
      }
    }
    return Promise.reject(error);
  }
);

export default api;
