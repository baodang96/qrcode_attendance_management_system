/**
 * Dịch vụ gọi API truy xuất dữ liệu báo cáo và thống kê tỷ lệ chuyên cần theo lớp học phần.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu tóm tắt kết quả chuyên cần của từng phiên điểm danh trong báo cáo.
 * @author baodang96
 */
export interface SessionSummary {
  // Mã định danh của phiên điểm danh
  sessionId: string;
  // Thời điểm bắt đầu mở phiên điểm danh (chuỗi thời gian ISO)
  startedAt: string;
  // Số lượng sinh viên đã điểm danh có mặt trong phiên
  attendedCount: number;
  // Tổng số sinh viên đăng ký trong lớp tại thời điểm phiên diễn ra
  enrolledCount: number;
  // Tỷ lệ phần trăm sinh viên tham gia điểm danh trong phiên học đó
  attendancePercent: number;
}

/**
 * Cấu trúc dữ liệu báo cáo tổng hợp tình hình điểm danh của một lớp học phần.
 * @author baodang96
 */
export interface ReportResponse {
  // Mã định danh của nhóm lớp / lớp học phần
  classGroupId: string;
  // Tên nhóm lớp / lớp học phần
  classGroupName: string;
  // Tên khóa học / môn học của lớp
  courseName: string;
  // Mã học phần của lớp
  courseCode: string;
  // Tên học kỳ diễn ra lớp học phần (tùy chọn)
  semester?: string;
  // Họ và tên giảng viên phụ trách lớp học phần (tùy chọn)
  lecturerName?: string;
  // Tổng số phiên điểm danh thực tế đã được mở của lớp học phần
  totalSessions: number;
  // Tổng số buổi học theo kế hoạch của cả khóa học (tùy chọn)
  courseTotalSessions?: number;
  // Tổng sĩ số sinh viên đăng ký theo học trong lớp
  totalEnrolled: number;
  // Số lượng sinh viên thuộc diện cảnh báo học vụ do vắng quá ngưỡng quy định
  warningStudentCount: number;
  // Tỷ lệ phần trăm đi học trung bình của toàn bộ lớp học phần qua các phiên
  averageAttendancePercent: number;
  // Danh sách thống kê chi tiết theo từng phiên điểm danh của lớp học phần
  sessions: SessionSummary[];
}

// Đối tượng dịch vụ cung cấp các phương thức gọi REST API phục vụ trang Báo cáo chuyên cần
export const reportService = {
  /**
   * Lấy danh sách báo cáo chuyên cần tổng hợp của tất cả các lớp học phần thuộc phạm vi quản lý.
   * Cách hoạt động: Không nhận tham số đầu vào, gửi request GET tới `/reports/attendance`
   * và trả về mảng `ReportResponse[]` chứa số liệu thống kê chuyên cần của từng lớp học phần.
   * @author baodang96
   */
  async getReports(): Promise<ReportResponse[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách báo cáo điểm danh của tất cả các lớp
    const response = await api.get<ReportResponse[]>('/reports/attendance');
    return response.data;
  },

  /**
   * Lấy báo cáo chuyên cần chi tiết của riêng một lớp học phần cụ thể.
   * Cách hoạt động: Nhận tham số `classGroupId` là mã nhóm lớp, gửi request GET tới `/reports/attendance/${classGroupId}`
   * và trả về đối tượng `ReportResponse` chứa chỉ số tổng quan cùng danh sách từng phiên học của lớp đó.
   * @author baodang96
   */
  async getClassGroupReport(classGroupId: string): Promise<ReportResponse> {
    // Biến cục bộ lưu phản hồi HTTP chứa dữ liệu báo cáo chuyên cần của lớp học phần được chọn
    const response = await api.get<ReportResponse>(`/reports/attendance/${classGroupId}`);
    return response.data;
  },
};
