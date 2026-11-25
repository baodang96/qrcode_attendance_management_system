/**
 * Dịch vụ gọi API quản lý cấu hình thang điểm chuyên cần, tính toán điểm tự động,
 * điều chỉnh điểm thủ công và thống kê điểm chuyên cần cho giảng viên và sinh viên.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu cấu hình quy tắc tính điểm chuyên cần của một lớp học phần.
 * @author baodang96
 */
export interface ScoreConfig {
  // Mã định danh bản ghi cấu hình điểm (tùy chọn khi tạo mới)
  id?: string;
  // Mã định danh lớp học phần áp dụng cấu hình điểm này
  classGroupId: string;
  // Cờ bật hoặc tắt tính năng chấm điểm chuyên cần cho lớp học phần
  enabled: boolean;
  // Điểm chuyên cần gốc mặc định ban đầu của mỗi sinh viên (ví dụ: 10 điểm)
  defaultScore: number;
  // Số điểm bị trừ cho mỗi buổi vắng mặt không phép
  absentPenalty: number;
  // Số điểm bị trừ cho mỗi buổi đi học trễ
  latePenalty: number;
}

/**
 * Cấu trúc dữ liệu chi tiết điểm chuyên cần của một sinh viên trong một phiên điểm danh cụ thể.
 * @author baodang96
 */
export interface AttendanceScore {
  // Mã định danh duy nhất của bản ghi điểm theo phiên (tùy chọn)
  id?: string;
  // Mã định danh của phiên điểm danh tương ứng
  sessionId: string;
  // Mã định danh người dùng của sinh viên
  studentId: string;
  // Họ và tên đầy đủ của sinh viên
  studentName: string;
  // Địa chỉ email của sinh viên
  studentEmail: string;
  // Số điểm sinh viên đạt được hoặc bị điều chỉnh ở phiên học này
  score: number;
  // Lý do ghi nhận điểm hoặc lý do cộng/trừ điểm (ví dụ: Có mặt, Đi trễ, Vắng mặt, Điều chỉnh tay...)
  reason: string;
  // Cờ đánh dấu điểm này đã được giảng viên chỉnh sửa thủ công hay tính tự động (tùy chọn)
  isManuallyAdjusted?: boolean;
  // Họ tên người thực hiện điều chỉnh điểm thủ công gần nhất (tùy chọn)
  adjustedByName?: string;
  // Thời điểm cập nhật bản ghi điểm gần nhất (tùy chọn)
  updatedAt?: string;
  // Thời điểm bắt đầu của phiên điểm danh tương ứng (tùy chọn)
  sessionStartedAt?: string;
  // Số thứ tự buổi học / phiên điểm danh trong lớp học phần (tùy chọn)
  sessionNumber?: number;
}

/**
 * Cấu trúc dữ liệu tổng hợp bảng điểm chuyên cần của một sinh viên qua tất cả các phiên trong lớp.
 * @author baodang96
 */
export interface StudentScoreSummary {
  // Mã định danh người dùng của sinh viên
  studentId: string;
  // Họ và tên của sinh viên
  studentName: string;
  // Địa chỉ email của sinh viên
  studentEmail: string;
  // Mảng chi tiết điểm của từng phiên học mà sinh viên đã trải qua
  sessionScores: AttendanceScore[];
  // Điểm trung bình chuyên cần qua các phiên (tùy chọn)
  averageScore?: number;
  // Tổng điểm chuyên cần cuối cùng của sinh viên trong lớp học phần
  totalScore: number;
}

/**
 * Cấu trúc dữ liệu thống kê điểm trung bình của cả lớp theo từng phiên điểm danh.
 * @author baodang96
 */
export interface SessionScoreStat {
  // Mã định danh phiên điểm danh
  sessionId: string;
  // Thời điểm mở phiên điểm danh
  startedAt: string;
  // Điểm chuyên cần trung bình của toàn bộ sinh viên trong phiên học này
  averageScore: number;
  // Tổng số sinh viên được tính điểm trong phiên học
  totalStudents: number;
  // Số thứ tự của phiên học trong tiến trình lớp học phần (tùy chọn)
  sessionNumber?: number;
}

/**
 * Cấu trúc dữ liệu thống kê tổng quan điểm chuyên cần của toàn bộ một lớp học phần.
 * @author baodang96
 */
export interface ClassScoreStatistics {
  // Mã định danh nhóm lớp / lớp học phần
  classGroupId: string;
  // Tên hiển thị của lớp học phần
  classGroupName: string;
  // Tên môn học / khóa học của lớp
  courseName: string;
  // Cờ cho biết lớp học phần này có đang bật chế độ tính điểm chuyên cần hay không
  scoringEnabled: boolean;
  // Điểm chuyên cần trung bình chung của toàn bộ lớp học phần
  overallAverageScore: number;
  // Danh sách số liệu thống kê điểm trung bình theo từng phiên học
  sessionStatistics: SessionScoreStat[];
}

// Đối tượng dịch vụ cung cấp các phương thức giao tiếp REST API quản lý và tra cứu điểm chuyên cần
export const scoreService = {
  /**
   * Lấy thông tin cấu hình quy tắc tính điểm chuyên cần hiện tại của một lớp học phần.
   * Cách hoạt động: Nhận `classGroupId`, gửi request GET tới `/classes/${classGroupId}/score-config`
   * và trả về đối tượng `ScoreConfig` của lớp học phần đó.
   * @author baodang96
   */
  async getScoreConfig(classGroupId: string): Promise<ScoreConfig> {
    // Biến cục bộ lưu phản hồi HTTP chứa cấu hình điểm chuyên cần của lớp học phần
    const res = await api.get<ScoreConfig>(`/classes/${classGroupId}/score-config`);
    return res.data;
  },

  /**
   * Lưu hoặc cập nhật cấu hình quy tắc tính điểm chuyên cần cho một lớp học phần.
   * Cách hoạt động: Nhận `classGroupId` và đối tượng `config` chứa các thiết lập điểm (`enabled`, `defaultScore`, `absentPenalty`, `latePenalty`),
   * gửi request PUT tới `/classes/${classGroupId}/score-config` và trả về đối tượng `ScoreConfig` sau khi lưu thành công.
   * @author baodang96
   */
  async saveScoreConfig(classGroupId: string, config: Partial<ScoreConfig>): Promise<ScoreConfig> {
    // Biến cục bộ lưu phản hồi HTTP sau khi cập nhật cấu hình điểm của lớp
    const res = await api.put<ScoreConfig>(`/classes/${classGroupId}/score-config`, config);
    return res.data;
  },

  /**
   * Lấy bảng tổng hợp điểm chuyên cần của toàn bộ sinh viên trong một lớp học phần.
   * Cách hoạt động: Nhận `classGroupId`, gửi request GET tới `/classes/${classGroupId}/scores`
   * và trả về mảng `StudentScoreSummary[]` chứa điểm chi tiết từng buổi và tổng điểm của mỗi sinh viên.
   * @author baodang96
   */
  async getClassScores(classGroupId: string): Promise<StudentScoreSummary[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách bảng điểm sinh viên của lớp học phần
    const res = await api.get<StudentScoreSummary[]>(`/classes/${classGroupId}/scores`);
    return res.data;
  },

  /**
   * Kích hoạt tính toán lại toàn bộ điểm chuyên cần cho các sinh viên trong lớp dựa trên cấu hình điểm hiện hành.
   * Cách hoạt động: Nhận `classGroupId`, gửi request POST tới `/classes/${classGroupId}/scores/calculate`
   * để Backend đồng bộ và tính lại điểm cho mọi phiên học trong lớp mà không trả về dữ liệu.
   * @author baodang96
   */
  async calculateClassScores(classGroupId: string): Promise<void> {
    await api.post(`/classes/${classGroupId}/scores/calculate`);
  },

  /**
   * Điều chỉnh thủ công số điểm chuyên cần và ghi chú lý do cho một sinh viên trong một phiên học cụ thể.
   * Cách hoạt động: Nhận `sessionId`, `studentId`, mức điểm mới `score` và lý do tùy chọn `reason`,
   * gửi request PUT tới `/sessions/${sessionId}/scores/${studentId}` và trả về bản ghi `AttendanceScore` đã cập nhật.
   * @author baodang96
   */
  async adjustStudentScore(sessionId: string, studentId: string, score: number, reason?: string): Promise<AttendanceScore> {
    // Biến cục bộ lưu phản hồi HTTP sau khi giảng viên điều chỉnh điểm của sinh viên trong phiên học
    const res = await api.put<AttendanceScore>(`/sessions/${sessionId}/scores/${studentId}`, { score, reason });
    return res.data;
  },

  /**
   * Lấy dữ liệu thống kê biểu đồ và điểm trung bình chuyên cần của một lớp học phần.
   * Cách hoạt động: Nhận `classGroupId`, gửi request GET tới `/classes/${classGroupId}/scores/statistics`
   * và trả về đối tượng `ClassScoreStatistics`.
   * @author baodang96
   */
  async getClassStatistics(classGroupId: string): Promise<ClassScoreStatistics> {
    // Biến cục bộ lưu phản hồi HTTP chứa các chỉ số thống kê điểm của lớp học phần
    const res = await api.get<ClassScoreStatistics>(`/classes/${classGroupId}/scores/statistics`);
    return res.data;
  },

  /**
   * Tra cứu bảng điểm chuyên cần cá nhân của sinh viên đang đăng nhập trong một lớp học phần cụ thể.
   * Cách hoạt động: Nhận `classGroupId`, gửi request GET tới `/scores/my/${classGroupId}`
   * và trả về đối tượng `StudentScoreSummary` của chính sinh viên đó.
   * @author baodang96
   */
  async getMyScoreInClass(classGroupId: string): Promise<StudentScoreSummary> {
    // Biến cục bộ lưu phản hồi HTTP chứa kết quả điểm cá nhân của sinh viên trong lớp được chọn
    const res = await api.get<StudentScoreSummary>(`/scores/my/${classGroupId}`);
    return res.data;
  },

  /**
   * Tra cứu toàn bộ bảng điểm chuyên cần của sinh viên đang đăng nhập trên tất cả các lớp học phần đã tham gia.
   * Cách hoạt động: Không nhận tham số đầu vào, gửi request GET tới `/scores/my`
   * và trả về mảng `StudentScoreSummary[]` tương ứng với từng lớp học phần của sinh viên.
   * @author baodang96
   */
  async getMyAllScores(): Promise<StudentScoreSummary[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách điểm chuyên cần ở tất cả các lớp của sinh viên
    const res = await api.get<StudentScoreSummary[]>(`/scores/my`);
    return res.data;
  }
};
