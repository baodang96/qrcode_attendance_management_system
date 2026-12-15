/**
 * Dịch vụ gọi API phục vụ các chức năng điểm danh bằng mã QR và quản lý lịch sử điểm danh.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu phản hồi thông tin một bản ghi điểm danh của sinh viên từ Backend.
 * @author baodang96
 */
export interface AttendanceResponse {
  // Mã định danh duy nhất của bản ghi điểm danh
  id: string;
  // Mã định danh của phiên điểm danh mà sinh viên tham gia
  sessionId: string;
  // Mã định danh người dùng (UUID/ID) của sinh viên thực hiện điểm danh
  studentId: string;
  // Họ và tên đầy đủ của sinh viên
  studentName: string;
  // Địa chỉ email của sinh viên
  studentEmail: string;
  // Thời điểm sinh viên quét mã QR điểm danh (chuỗi thời gian ISO hoặc null nếu chưa quét)
  scannedAt: string | null;
  // Trạng thái xác thực điểm danh (hợp lệ, đi trễ, trùng lặp, bị từ chối, có phép, hoặc vắng mặt)
  verificationStatus: 'VERIFIED' | 'LATE' | 'DUPLICATE' | 'REJECTED' | 'EXCUSED' | 'ABSENT';
  // Ghi chú bổ sung của giảng viên cho bản ghi điểm danh (nếu có)
  note?: string | null;
  // Thông báo phản hồi chi tiết kết quả xử lý điểm danh từ hệ thống
  message: string | null;
  // Vĩ độ GPS của thiết bị sinh viên tại thời điểm quét mã QR
  latitude?: number | null;
  // Kinh độ GPS của thiết bị sinh viên tại thời điểm quét mã QR
  longitude?: number | null;
  // Khoảng cách tính bằng mét từ vị trí sinh viên đến vị trí mở phiên của giảng viên
  distanceMeters?: number | null;
  // Mã định danh thiết bị (fingerprint/UUID thiết bị) dùng để chống điểm danh hộ trên cùng thiết bị
  deviceId?: string | null;
  // Điểm nghi vấn gian lận AI (0.0 -> 1.0)
  fraudScore?: number | null;
  // Mức độ nghi vấn gian lận AI
  fraudLevel?: 'NORMAL' | 'SUSPICIOUS' | 'HIGH_RISK' | null;
  // Danh sách lý do cảnh báo gian lận AI bằng tiếng Việt
  fraudReasons?: string[] | null;
}

// Đối tượng dịch vụ cung cấp các phương thức giao tiếp REST API liên quan đến nghiệp vụ điểm danh
export const attendanceService = {
  /**
   * Gửi yêu cầu điểm danh của sinh viên bằng mã QR kèm tọa độ định vị GPS và mã thiết bị.
   * Cách hoạt động: Nhận vào `qrToken` bắt buộc và các tham số tùy chọn `latitude`, `longitude`, `deviceId`;
   * khởi tạo đối tượng `payload` chứa `qrToken`, kiểm tra nếu có đủ vĩ độ và kinh độ thì gắn thêm tọa độ vào `payload`,
   * nếu có `deviceId` thì gắn thêm vào `payload`, sau đó gửi request POST tới `/attendance` và trả về dữ liệu kết quả điểm danh `AttendanceResponse`.
   * @author baodang96
   */
  async submitAttendance(qrToken: string, latitude?: number, longitude?: number, deviceId?: string): Promise<AttendanceResponse> {
    // Biến cục bộ chứa dữ liệu body sẽ gửi lên API điểm danh, khởi tạo ban đầu với mã qrToken
    const payload: { qrToken: string; latitude?: number; longitude?: number; deviceId?: string } = { qrToken };
    if (latitude != null && longitude != null) {
      payload.latitude = latitude;
      payload.longitude = longitude;
    }
    if (deviceId) {
      payload.deviceId = deviceId;
    }
    // Biến cục bộ lưu phản hồi HTTP trả về từ API khi gửi yêu cầu điểm danh
    const response = await api.post<AttendanceResponse>('/attendance', payload);
    return response.data;
  },

  /**
   * Lấy danh sách toàn bộ bản ghi điểm danh của sinh viên trong một phiên học cụ thể.
   * Cách hoạt động: Nhận tham số `sessionId` là mã phiên điểm danh, gửi request GET tới `/sessions/${sessionId}/attendance`,
   * sau đó trích xuất và trả về mảng `AttendanceResponse[]` từ dữ liệu phản hồi.
   * @author baodang96
   */
  async getSessionAttendance(sessionId: string): Promise<AttendanceResponse[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách điểm danh của phiên học từ server
    const response = await api.get<AttendanceResponse[]>(`/sessions/${sessionId}/attendance`);
    return response.data;
  },

  /**
   * Cập nhật thủ công trạng thái điểm danh và ghi chú cho một sinh viên trong phiên học (dành cho giảng viên/quản trị viên).
   * Cách hoạt động: Nhận vào `sessionId`, `studentId`, trạng thái mới `verificationStatus` và ghi chú tùy chọn `note`;
   * gửi request PUT tới `/sessions/${sessionId}/attendance/${studentId}` kèm body `{ verificationStatus, note }`
   * và trả về đối tượng `AttendanceResponse` sau khi đã cập nhật thành công.
   * @author baodang96
   */
  async updateStudentAttendance(sessionId: string, studentId: string, verificationStatus: string, note?: string): Promise<AttendanceResponse> {
    // Biến cục bộ lưu phản hồi HTTP sau khi gọi API cập nhật trạng thái điểm danh của sinh viên
    const response = await api.put<AttendanceResponse>(`/sessions/${sessionId}/attendance/${studentId}`, {
      verificationStatus,
      note,
    });
    return response.data;
  },

  /**
   * Lấy toàn bộ lịch sử điểm danh cá nhân của sinh viên đang đăng nhập hiện tại.
   * Cách hoạt động: Không nhận tham số đầu vào (dựa trên JWT token của người dùng hiện hành), gửi request GET tới `/attendance/my`
   * và trả về mảng `AttendanceResponse[]` chứa lịch sử các lần điểm danh của sinh viên đó.
   * @author baodang96
   */
  async getMyAttendance(): Promise<AttendanceResponse[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách lịch sử điểm danh cá nhân từ server
    const response = await api.get<AttendanceResponse[]>('/attendance/my');
    return response.data;
  },
};
