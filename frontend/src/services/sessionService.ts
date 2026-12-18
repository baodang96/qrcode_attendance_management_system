/**
 * Dịch vụ gọi API và các hàm tiện ích quản lý vòng đời phiên điểm danh QR (tạo phiên, đóng phiên,
 * mở lại phiên, cấu hình bán kính định vị Geofencing, tạo URL ảnh QR và kiểm tra thời hạn phiên).
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu chi tiết của một phiên điểm danh (Attendance Session) trả về từ Backend.
 * @author baodang96
 */
export interface SessionResponse {
  // Mã định danh duy nhất của phiên điểm danh
  id: string;
  // Mã định danh nhóm lớp / lớp học phần diễn ra phiên điểm danh
  classGroupId: string;
  // Tên hiển thị của nhóm lớp / lớp học phần
  classGroupName: string;
  // Tên khóa học / môn học tương ứng
  courseName: string;
  // Mã học phần tương ứng
  courseCode: string;
  // Mã định danh tài khoản của giảng viên mở phiên điểm danh
  lecturerId: string;
  // Họ và tên của giảng viên mở phiên điểm danh
  lecturerName: string;
  // Thời điểm bắt đầu khởi tạo phiên điểm danh (chuỗi thời gian ISO)
  startedAt: string;
  // Thời điểm phiên điểm danh kết thúc hoặc bị đóng (chuỗi ISO hoặc null nếu đang hoạt động)
  endedAt: string | null;
  // Chuỗi mã thông báo bảo mật dùng để sinh mã QR cho sinh viên quét
  qrToken: string;
  // Chỉ số khung thời gian xoay vòng QR hiện tại (slot = floor(epochSeconds / qrRotationSeconds))
  qrSlot?: number;
  // Chữ ký HMAC-SHA256 tương ứng với cặp (qrToken, qrSlot)
  qrSignature?: string;
  // Chu kỳ xoay vòng mã QR tính bằng giây (cấu hình từ .env QR_ROTATION_SECONDS, mặc định 15s)
  qrRotationSeconds?: number;
  // Số giây còn lại trong khung thời gian hiện tại (đồng bộ từ server)
  qrSlotExpiresInSeconds?: number;
  // Thời điểm hết hạn hiệu lực của mã QR hiện tại (chuỗi thời gian ISO)
  qrExpiresAt: string;
  // Trạng thái hiện tại của phiên điểm danh (Đang mở, Đã hết hạn, Đã đóng, hoặc Đang mở lại)
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED' | 'REOPENED';
  // Số lượng sinh viên đã điểm danh thành công trong phiên này
  attendanceCount: number;
  // Tổng sĩ số sinh viên đăng ký trong lớp học phần
  enrolledCount: number;
  // Vĩ độ GPS tâm vùng điểm danh của giảng viên khi bật giới hạn vị trí (tùy chọn)
  latitude?: number;
  // Kinh độ GPS tâm vùng điểm danh của giảng viên khi bật giới hạn vị trí (tùy chọn)
  longitude?: number;
  // Bán kính tối đa tính bằng mét cho phép sinh viên quét mã hợp lệ tính từ vị trí giảng viên (tùy chọn)
  maxRadiusMeters?: number;
  // Cờ cho biết tính năng giới hạn khoảng cách địa lý (Geofencing) có đang bật cho phiên này không (tùy chọn)
  geofencingEnabled?: boolean;
  // Cờ cho biết phiên điểm danh này có đủ điều kiện để giảng viên mở lại hay không (tùy chọn)
  canReopen?: boolean;
  // Thời điểm phiên điểm danh được mở lại (nếu có, tùy chọn)
  reopenedAt?: string;
  // Cờ đánh dấu phiên điểm danh đã từng được thực hiện mở lại hay chưa (tùy chọn)
  hasReopened?: boolean;
  // Mã định danh buổi học trong thời khóa biểu gắn với phiên điểm danh này (tùy chọn)
  lessonId?: number;
  // Số thứ tự buổi học tương ứng trong kế hoạch giảng dạy (tùy chọn)
  lessonOrder?: number;
  // Ngày diễn ra buổi học theo thời khóa biểu (tùy chọn)
  lessonDate?: string;
  // Tiết học bắt đầu của buổi học gắn với phiên (tùy chọn)
  startPeriod?: number;
  // Tiết học kết thúc của buổi học gắn với phiên (tùy chọn)
  endPeriod?: number;
  // Giờ bắt đầu của buổi học theo khung tiết chuẩn (tùy chọn)
  lessonStartTime?: string;
  // Giờ kết thúc của buổi học theo khung tiết chuẩn (tùy chọn)
  lessonEndTime?: string;
}

/**
 * Cấu trúc dữ liệu rút gọn của một nhóm lớp học phần dùng khi chọn lớp mở phiên điểm danh.
 * @author baodang96
 */
export interface ClassGroup {
  // Mã định danh duy nhất của nhóm lớp học phần
  id: string;
  // Tên hiển thị của nhóm lớp học phần
  name: string;
  // Tên môn học / khóa học của lớp
  courseName: string;
  // Mã học phần của lớp
  courseCode: string;
  // Họ và tên giảng viên phụ trách lớp học phần
  lecturerName: string;
  // Tên học kỳ của lớp học phần (tùy chọn)
  semester?: string;
}

// Đối tượng dịch vụ quản lý toàn bộ thao tác API và xử lý trạng thái cục bộ của phiên điểm danh
export const sessionService = {
  /**
   * Khởi tạo một phiên điểm danh QR mới cho lớp học phần, hỗ trợ cấu hình thời lượng và vùng định vị GPS.
   * Cách hoạt động: Nhận `classGroupId`, thời lượng hiệu lực `durationMinutes` (mặc định 10 phút), cùng tọa độ tùy chọn `latitude`, `longitude`, `maxRadiusMeters`;
   * đóng gói `payload` cơ bản gồm `classGroupId` và `durationMinutes`, nếu có đủ tọa độ GPS thì bổ sung vĩ độ, kinh độ và bán kính tối đa (mặc định 100m nếu không truyền),
   * sau đó gửi request POST tới `/sessions` và trả về đối tượng `SessionResponse` vừa tạo.
   * @author baodang96
   */
  async createSession(
    classGroupId: string,
    durationMinutes: number = 10,
    latitude?: number,
    longitude?: number,
    maxRadiusMeters?: number
  ): Promise<SessionResponse> {
    // Biến cục bộ chứa dữ liệu body gửi lên server để khởi tạo phiên điểm danh mới
    const payload: Record<string, any> = { classGroupId, durationMinutes };
    if (latitude != null && longitude != null) {
      payload.latitude = latitude;
      payload.longitude = longitude;
      payload.maxRadiusMeters = maxRadiusMeters ?? 100;
    }
    // Biến cục bộ lưu phản hồi HTTP trả về thông tin phiên điểm danh vừa tạo
    const response = await api.post<SessionResponse>('/sessions', payload);
    return response.data;
  },

  /**
   * Lấy danh sách tất cả các phiên điểm danh thuộc quyền quản lý hoặc tham gia của người dùng hiện tại.
   * Cách hoạt động: Không nhận tham số đầu vào, gửi request GET tới `/sessions`
   * và trả về mảng `SessionResponse[]`.
   * @author baodang96
   */
  async getSessions(): Promise<SessionResponse[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách toàn bộ các phiên điểm danh
    const response = await api.get<SessionResponse[]>('/sessions');
    return response.data;
  },

  /**
   * Lấy thông tin chi tiết của một phiên điểm danh cụ thể theo mã định danh.
   * Cách hoạt động: Nhận tham số `id` của phiên điểm danh, gửi request GET tới `/sessions/${id}`
   * và trả về đối tượng `SessionResponse` chi tiết của phiên đó.
   * @author baodang96
   */
  async getSession(id: string): Promise<SessionResponse> {
    // Biến cục bộ lưu phản hồi HTTP chứa thông tin chi tiết của phiên điểm danh cần tra cứu
    const response = await api.get<SessionResponse>(`/sessions/${id}`);
    return response.data;
  },

  /**
   * Lấy thông tin mã QR động hiện hành (qrSlot, qrSignature, qrRotationSeconds, qrSlotExpiresInSeconds)
   * phục vụ xoay vòng chữ ký QR định kỳ theo cấu hình QR_ROTATION_SECONDS.
   */
  async getDynamicQrToken(id: string): Promise<SessionResponse> {
    const response = await api.get<SessionResponse>(`/sessions/${id}/qr-token`);
    return response.data;
  },

  /**
   * Đóng kết thúc sớm một phiên điểm danh đang mở.
   * Cách hoạt động: Nhận tham số `id` của phiên điểm danh, gửi request PUT tới `/sessions/${id}/close`
   * để chuyển trạng thái phiên sang đã đóng trên Backend và trả về đối tượng `SessionResponse` đã cập nhật.
   * @author baodang96
   */
  async closeSession(id: string): Promise<SessionResponse> {
    // Biến cục bộ lưu phản hồi HTTP sau khi gửi yêu cầu đóng phiên điểm danh
    const response = await api.put<SessionResponse>(`/sessions/${id}/close`);
    return response.data;
  },

  /**
   * Mở lại một phiên điểm danh đã hết hạn/đóng để cho phép sinh viên điểm danh bổ sung (ví dụ: điểm danh trễ).
   * Cách hoạt động: Nhận `id` phiên học, thời gian mở thêm `durationMinutes` (mặc định 15 phút) và thông số vị trí tùy chọn `latitude`, `longitude`, `maxRadiusMeters`;
   * xây dựng đối tượng `payload` chứa thời lượng và tọa độ/bán kính nếu được cung cấp, gửi request PUT tới `/sessions/${id}/reopen`
   * và trả về đối tượng `SessionResponse` ở trạng thái mở lại.
   * @author baodang96
   */
  async reopenSession(
    id: string,
    durationMinutes: number = 15,
    latitude?: number,
    longitude?: number,
    maxRadiusMeters?: number
  ): Promise<SessionResponse> {
    // Biến cục bộ lưu cấu hình thời lượng và định vị GPS gửi kèm yêu cầu mở lại phiên điểm danh
    const payload: {
      durationMinutes: number;
      latitude?: number;
      longitude?: number;
      maxRadiusMeters?: number;
    } = { durationMinutes };
    if (latitude !== undefined && longitude !== undefined) {
      payload.latitude = latitude;
      payload.longitude = longitude;
    }
    if (maxRadiusMeters !== undefined) {
      payload.maxRadiusMeters = maxRadiusMeters;
    }
    // Biến cục bộ lưu phản hồi HTTP sau khi gọi API mở lại phiên điểm danh
    const response = await api.put<SessionResponse>(`/sessions/${id}/reopen`, payload);
    return response.data;
  },

  /**
   * Lấy danh sách các nhóm lớp học phần để giảng viên lựa chọn khi mở phiên điểm danh.
   * Cách hoạt động: Gửi request GET tới `/class-groups` và trả về mảng `ClassGroup[]`.
   * @author baodang96
   */
  async getClassGroups(): Promise<ClassGroup[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách nhóm lớp học phần
    const response = await api.get<ClassGroup[]>('/class-groups');
    return response.data;
  },

  /**
   * Lấy danh sách tất cả các phiên điểm danh thuộc về một nhóm lớp học phần cụ thể.
   * Cách hoạt động: Nhận `classGroupId`, gửi request GET tới `/sessions/class-group/${classGroupId}`
   * và trả về mảng `SessionResponse[]` của lớp học phần đó.
   * @author baodang96
   */
  async getSessionsByClassGroup(classGroupId: string): Promise<SessionResponse[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách phiên điểm danh của lớp học phần được chỉ định
    const response = await api.get<SessionResponse[]>(`/sessions/class-group/${classGroupId}`);
    return response.data;
  },

  /**
   * Tạo đường dẫn URL trực tiếp tới hình ảnh mã QR của phiên điểm danh để nhúng vào thẻ `<img>`.
   * Cách hoạt động: Nhận `sessionId`, đọc `accessToken` từ `localStorage` để đính kèm vào query parameter `token`
   * (do thẻ `<img>` trình duyệt không tự gửi kèm Authorization header của Axios) và trả về chuỗi đường dẫn `/api/sessions/${sessionId}/qrcode?token=${token}`.
   * @author baodang96
   */
  getQrCodeUrl(sessionId: string): string {
    // Biến cục bộ lấy chuỗi JWT access token từ localStorage để truyền qua query string khi tải ảnh QR
    const token = localStorage.getItem('accessToken');
    return `/api/sessions/${sessionId}/qrcode?token=${token}`;
  },

  /**
   * Kiểm tra xem một phiên điểm danh hiện đã hết hạn hoặc đã đóng hay chưa ở phía client.
   * Cách hoạt động: Nhận đối tượng `session`; nếu `status` là `'CLOSED'` hoặc `'EXPIRED'` thì trả về `true` ngay lập tức,
   * nếu không có mốc `qrExpiresAt` thì trả về `false`, ngược lại so sánh mốc thời gian `qrExpiresAt` với thời gian hiện tại `Date.now()`
   * và trả về `true` nếu thời gian hết hạn nhỏ hơn hoặc bằng hiện tại.
   * @author baodang96
   */
  isExpired(session: SessionResponse): boolean {
    if (session.status === 'CLOSED' || session.status === 'EXPIRED') return true;
    if (!session.qrExpiresAt) return false;
    return new Date(session.qrExpiresAt).getTime() <= Date.now();
  },

  /**
   * Kiểm tra thời hạn hiệu lực của phiên điểm danh và tự động cập nhật trạng thái hiển thị phía client nếu đã quá giờ.
   * Cách hoạt động: Nhận đối tượng `session`; kiểm tra nếu phiên đang ở trạng thái `'ACTIVE'` hoặc `'REOPENED'` và có mốc `qrExpiresAt`:
   * khi thời điểm `qrExpiresAt` đã qua so với `Date.now()`, xác định trạng thái mới `newStatus` là `'CLOSED'` (nếu trước đó là `'REOPENED'`)
   * hoặc `'EXPIRED'` (nếu trước đó là `'ACTIVE'`), rồi trả về bản sao đối tượng `session` mới với `status` và `endedAt` đã cập nhật;
   * nếu chưa hết hạn thì trả về nguyên đối tượng `session` ban đầu.
   * @author baodang96
   */
  checkAndUpdateStatus(session: SessionResponse): SessionResponse {
    if ((session.status === 'ACTIVE' || session.status === 'REOPENED') && session.qrExpiresAt) {
      if (new Date(session.qrExpiresAt).getTime() <= Date.now()) {
        // Biến cục bộ xác định trạng thái kết thúc phù hợp: chuyển sang CLOSED nếu là phiên mở lại, ngược lại chuyển sang EXPIRED
        const newStatus = session.status === 'REOPENED' ? 'CLOSED' : 'EXPIRED';
        return { ...session, status: newStatus, endedAt: session.qrExpiresAt };
      }
    }
    return session;
  },
};
