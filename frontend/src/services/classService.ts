/**
 * Dịch vụ gọi API quản lý danh mục đào tạo: Khoa, Môn học, Lớp danh nghĩa, Học kỳ,
 * Khóa học / Lớp học phần, Tiết học, Lịch học theo buổi và Danh sách sinh viên trong lớp.
 * @author baodang96
 */
import api from './api';

/**
 * Cấu trúc dữ liệu thông tin một nhóm lớp / lớp học phần (Class Group).
 * @author baodang96
 */
export interface ClassGroupDto {
  // Mã định danh duy nhất của nhóm lớp / lớp học phần
  id: string;
  // Tên hiển thị của nhóm lớp học phần
  name: string;
  // Tên khóa học / học phần tương ứng
  courseName: string;
  // Mã khóa học / mã lớp học phần
  courseCode: string;
  // Tên môn học gốc trong chương trình đào tạo (tùy chọn)
  subjectName?: string;
  // Mã môn học gốc trong chương trình đào tạo (tùy chọn)
  subjectCode?: string;
  // Tên khoa phụ trách môn học / lớp học phần (tùy chọn)
  departmentName?: string;
  // Họ và tên giảng viên phụ trách giảng dạy lớp học phần
  lecturerName: string;
  // Tên học kỳ diễn ra lớp học phần (tùy chọn)
  semester?: string;
  // Mã ID học kỳ diễn ra lớp học phần (tùy chọn)
  semesterId?: number;
  // Tên học kỳ chuẩn hóa từ backend (tùy chọn)
  semesterName?: string;
  // Cờ đánh dấu sinh viên hiện tại có bị cấm thi ở lớp học phần này hay không (tùy chọn)
  examBanned?: boolean;
  // Tổng số buổi học dự kiến của lớp học phần (tùy chọn)
  totalSessions?: number;
  // Tổng số tiết học của toàn bộ lớp học phần (tùy chọn)
  totalPeriods?: number;
  // Cờ cho biết lớp học phần hiện đang trong học kỳ hoạt động hay không (tùy chọn)
  isActive?: boolean;
}

export interface LecturerScheduleConflictDto {
  rowKey: string;
  lessonIndex: number;
  lessonDate: string;
  startPeriod: number;
  endPeriod: number;
  lecturerId: number;
  lecturerName: string;
  conflictCourseName: string;
  conflictSubjectName: string;
  conflictStartPeriod: number;
  conflictEndPeriod: number;
  conflictSource: 'DB' | 'BATCH';
  message: string;
}

export interface StudentScheduleConflictDetailDto {
  lessonDate: string;
  targetStartPeriod: number;
  targetEndPeriod: number;
  conflictStartPeriod: number;
  conflictEndPeriod: number;
  conflictCourseName: string;
  conflictSubjectName: string;
  source: 'DB' | 'BATCH';
}

export interface StudentScheduleConflictDto {
  rowKey: string;
  studentIndex: number;
  studentId: string;
  studentName: string;
  email: string;
  conflictingSubjects: string[];
  message: string;
  details: StudentScheduleConflictDetailDto[];
}

/**
 * Cấu trúc dữ liệu khung giờ của một tiết học tiêu chuẩn trong ngày.
 * @author baodang96
 */
export interface StudyPeriodDto {
  // Số thứ tự của tiết học (ví dụ: tiết 1 đến tiết 15)
  periodNumber: number;
  // Ca học trong ngày (ví dụ: Sáng, Chiều, Tối)
  shift: string;
  // Thời gian bắt đầu của tiết học (định dạng HH:mm)
  startTime: string;
  // Thời gian kết thúc của tiết học (định dạng HH:mm)
  endTime: string;
}

/**
 * Cấu trúc dữ liệu chi tiết của một buổi học cụ thể trong lịch trình lớp học phần.
 * @author baodang96
 */
export interface CourseLessonDto {
  // Mã định danh duy nhất của buổi học
  id: number;
  // Mã định danh của khóa học / lớp học phần sở hữu buổi học này
  courseId: number;
  // Thứ tự buổi học trong tiến trình giảng dạy (ví dụ: Buổi 1, Buổi 2...)
  lessonOrder: number;
  // Ngày diễn ra buổi học (định dạng YYYY-MM-DD)
  lessonDate: string;
  // Số lượng tiết học của buổi học này
  numPeriods: number;
  // Tiết bắt đầu của buổi học
  startPeriod: number;
  // Tiết kết thúc của buổi học
  endPeriod: number;
  // Giờ bắt đầu thực tế tương ứng với tiết bắt đầu (tùy chọn)
  startTime?: string;
  // Giờ kết thúc thực tế tương ứng với tiết kết thúc (tùy chọn)
  endTime?: string;
  // Ca học của buổi học (Sáng / Chiều / Tối, tùy chọn)
  shift?: string;
  // Trạng thái tiến độ của buổi học (Sắp diễn ra, Đang diễn ra, Đã hoàn thành, Bỏ lỡ)
  status: 'UPCOMING' | 'IN_PROGRESS' | 'COMPLETED' | 'MISSED';
  // Cờ cho biết lịch buổi học này còn được phép chỉnh sửa ngày/tiết hay không
  editable: boolean;
  // Mã định danh phiên điểm danh QR gắn với buổi học (nếu đã tạo phiên)
  sessionId?: string | null;
  // Trạng thái hiện tại của phiên điểm danh gắn với buổi học (ACTIVE, CLOSED, EXPIRED, REOPENED...)
  sessionStatus?: string | null;
  // Cờ cho biết giảng viên có thể mở lại phiên điểm danh của buổi học này hay không
  canReopen?: boolean;
  // Cờ đánh dấu phiên điểm danh của buổi học này đã từng được mở lại trước đó hay chưa
  hasReopened?: boolean;
  // Số lượng sinh viên đã điểm danh có mặt trong buổi học (tùy chọn)
  attendanceCount?: number;
  // Tổng số sinh viên đăng ký theo học lớp học phần này (tùy chọn)
  enrolledCount?: number;
  // Tên lớp học phần / khóa học (phục vụ hiển thị trên thời khóa biểu tổng hợp)
  courseName?: string;
  // Mã lớp học phần / khóa học (phục vụ hiển thị trên thời khóa biểu tổng hợp)
  courseCode?: string;
  // Tên môn học tương ứng của buổi học (tùy chọn)
  subjectName?: string;
  // Mã môn học tương ứng của buổi học (tùy chọn)
  subjectCode?: string;
  // Họ tên giảng viên giảng dạy buổi học (tùy chọn)
  lecturerName?: string;
  // Tên học kỳ chứa buổi học này (tùy chọn)
  semesterName?: string;
  // Cờ cho biết khóa học của buổi học này còn đang hoạt động hay không (tùy chọn)
  courseActive?: boolean;
  // Cờ cho biết hiện tại có đủ điều kiện thời gian để tạo mã QR điểm danh cho buổi học không
  canCreateQr?: boolean;
  // Trạng thái điểm danh cá nhân của sinh viên đang xem đối với buổi học này (tùy chọn)
  myAttendanceStatus?: 'VERIFIED' | 'LATE' | 'EXCUSED' | 'ABSENT' | 'DUPLICATE' | 'REJECTED' | 'NONE' | null;
  // Thời điểm sinh viên đang xem đã quét mã QR trong buổi học này (tùy chọn)
  myScannedAt?: string | null;
}

/**
 * Cấu trúc dữ liệu kiểm tra trạng thái buổi học hiện hành của một lớp học phần theo giờ máy chủ.
 * @author baodang96
 */
export interface CurrentLessonStatusDto {
  // Mã định danh của khóa học / lớp học phần đang kiểm tra
  courseId: number;
  // Tên của khóa học / lớp học phần
  courseName: string;
  // Thời gian hiện tại trên máy chủ Backend để đồng bộ kiểm tra khung giờ học
  serverTime: string;
  // Cờ cho biết thời điểm hiện tại có nằm trong khung giờ diễn ra buổi học hay không
  inLessonTime: boolean;
  // Cờ cho phép giảng viên khởi tạo phiên điểm danh QR ngay lúc này hay không
  canCreateQr: boolean;
  // Cờ cho biết buổi học hiện tại đã có phiên điểm danh nào được tạo hay chưa
  hasSession: boolean;
  // Mã định danh phiên điểm danh hiện tại của buổi học (nếu đã tạo)
  sessionId?: string;
  // Trạng thái của phiên điểm danh hiện tại (nếu có)
  sessionStatus?: string;
  // Cờ cho biết phiên điểm danh đã đóng có được phép mở lại hay không
  canReopen?: boolean;
  // Cờ cho biết phiên điểm danh này đã từng được mở lại hay chưa
  hasReopened?: boolean;
  // Thông tin chi tiết của buổi học đang diễn ra ngay thời điểm hiện tại (nếu có)
  currentLesson?: CourseLessonDto | null;
  // Thông tin chi tiết của buổi học kế tiếp sắp tới (nếu hiện tại không có buổi nào đang diễn ra)
  nextLesson?: CourseLessonDto | null;
  // Thông báo mô tả trạng thái hiện tại để hiển thị hướng dẫn cho người dùng
  message: string;
}

/**
 * Cấu trúc dữ liệu thông tin một Khoa / Viện đào tạo (Department).
 * @author baodang96
 */
export interface DepartmentDto {
  // Mã định danh duy nhất của khoa
  id: string;
  // Mã viết tắt của khoa (ví dụ: FIT, FBA...)
  code: string;
  // Tên đầy đủ của khoa đào tạo
  name: string;
}

/**
 * Cấu trúc dữ liệu thông tin một Môn học (Subject) trong chương trình đào tạo.
 * @author baodang96
 */
export interface SubjectDto {
  // Mã định danh duy nhất của môn học
  id: string;
  // Mã môn học theo quy định học vụ
  code: string;
  // Tên đầy đủ của môn học
  name: string;
  // Số tín chỉ của môn học
  credits: number;
  // Mã định danh khoa quản lý chuyên môn của môn học
  departmentId: string;
  // Tên khoa quản lý môn học
  departmentName: string;
  // Mã viết tắt của khoa quản lý môn học
  departmentCode: string;
}

/**
 * Cấu trúc dữ liệu thông tin một Lớp danh nghĩa / Lớp sinh hoạt (Nominal Class).
 * @author baodang96
 */
export interface NominalClassDto {
  // Mã định danh duy nhất của lớp danh nghĩa
  id: string;
  // Tên mã lớp danh nghĩa (ví dụ: DHKTPM17A)
  name: string;
  // Mã định danh khoa trực thuộc của lớp danh nghĩa (tùy chọn)
  departmentId?: string;
  // Tên khoa trực thuộc của lớp danh nghĩa (tùy chọn)
  departmentName?: string;
}

/**
 * Cấu trúc dữ liệu thông tin một Học kỳ (Semester).
 * @author baodang96
 */
export interface SemesterDto {
  // Mã định danh duy nhất của học kỳ
  id: number;
  // Tên hiển thị của học kỳ (ví dụ: HK1 2026-2027)
  name: string;
  // Ngày bắt đầu học kỳ (định dạng YYYY-MM-DD, tùy chọn)
  startDate?: string;
  // Ngày kết thúc học kỳ (định dạng YYYY-MM-DD, tùy chọn)
  endDate?: string;
  // Cờ đánh dấu đây có phải là học kỳ hiện hành đang diễn ra hay không (tùy chọn)
  isCurrent?: boolean;
}

/**
 * Cấu trúc dữ liệu thông tin cơ bản của một Khóa học (Course).
 * @author baodang96
 */
export interface CourseDto {
  // Mã định danh duy nhất của khóa học
  id: string;
  // Tên của khóa học
  name: string;
  // Mã học phần của khóa học
  code: string;
  // Tổng số buổi học thiết lập cho khóa học (tùy chọn)
  totalSessions?: number;
  // Đối tượng thông tin học kỳ mà khóa học này trực thuộc (tùy chọn)
  semester?: SemesterDto;
}

/**
 * Cấu trúc dữ liệu thông tin sinh viên ghi danh trong lớp học phần.
 * @author baodang96
 */
export interface StudentDto {
  // Mã định danh tài khoản người dùng của sinh viên trong cơ sở dữ liệu
  id: string;
  // Mã số sinh viên (MSSV)
  studentId: string;
  // Họ và tên đầy đủ của sinh viên
  name: string;
  // Địa chỉ email của sinh viên
  email: string;
  // Giới tính của sinh viên (tùy chọn)
  gender?: string;
  // Số điện thoại liên hệ của sinh viên (tùy chọn)
  phone?: string;
  // Ngày tháng năm sinh của sinh viên (tùy chọn)
  dob?: string;
  // Thời điểm sinh viên được thêm / đăng ký vào lớp học phần (tùy chọn)
  enrolledAt?: string;
  // Mã định danh lớp danh nghĩa của sinh viên (tùy chọn)
  classGroupId?: string;
  // Tên lớp danh nghĩa của sinh viên (tùy chọn)
  classGroupName?: string;
  // Cờ đánh dấu sinh viên có đang bị cấm thi ở lớp học phần này hay không (tùy chọn)
  examBanned?: boolean;
  // Số buổi sinh viên đã điểm danh hợp lệ trong lớp học phần (tùy chọn)
  attendedCount?: number;
  // Tổng số buổi điểm danh của lớp học phần tính đến hiện tại (tùy chọn)
  totalSessions?: number;
}

// Đối tượng dịch vụ tập hợp các phương thức gọi REST API quản lý khoa, môn học, học kỳ, lớp học phần, lịch học và sinh viên
export const classService = {
  /**
   * Lấy danh sách tất cả các khoa đào tạo trong hệ thống.
   * Cách hoạt động: Gửi request GET tới `/departments` và trả về mảng `DepartmentDto[]` từ dữ liệu phản hồi.
   * @author baodang96
   */
  async getDepartments(): Promise<DepartmentDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách các khoa từ server
    const res = await api.get<DepartmentDto[]>('/departments');
    return res.data;
  },

  /**
   * Tạo mới một khoa đào tạo trong hệ thống.
   * Cách hoạt động: Nhận vào mã khoa `code` và tên khoa `name`, gửi request POST tới `/departments`
   * với body `{ code, name }` và trả về đối tượng `DepartmentDto` vừa được khởi tạo.
   * @author baodang96
   */
  async createDepartment(code: string, name: string): Promise<DepartmentDto> {
    // Biến cục bộ lưu phản hồi HTTP sau khi gọi API thêm mới khoa đào tạo
    const res = await api.post<DepartmentDto>('/departments', { code, name });
    return res.data;
  },

  /**
   * Lấy danh sách các môn học, hỗ trợ lọc theo mã khoa nếu được truyền vào.
   * Cách hoạt động: Nhận tham số tùy chọn `departmentId`, tạo đối tượng query `params` chứa `departmentId` nếu có,
   * gửi request GET tới `/subjects` kèm `params` và trả về mảng `SubjectDto[]`.
   * @author baodang96
   */
  async getSubjects(departmentId?: string): Promise<SubjectDto[]> {
    // Biến cục bộ xây dựng tham số truy vấn URL để lọc môn học theo khoa (nếu có truyền departmentId)
    const params = departmentId ? { departmentId } : {};
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách môn học từ server
    const res = await api.get<SubjectDto[]>('/subjects', { params });
    return res.data;
  },

  /**
   * Tạo mới một môn học thuộc một khoa xác định.
   * Cách hoạt động: Nhận vào mã môn `code`, tên môn `name`, mã khoa `departmentId` và số tín chỉ `credits` (mặc định là 3);
   * gửi request POST tới `/subjects` và trả về đối tượng `SubjectDto` vừa được lưu.
   * @author baodang96
   */
  async createSubject(code: string, name: string, departmentId: string, credits: number = 3): Promise<SubjectDto> {
    // Biến cục bộ lưu phản hồi HTTP sau khi gọi API tạo môn học mới
    const res = await api.post<SubjectDto>('/subjects', { code, name, departmentId, credits });
    return res.data;
  },

  /**
   * Lấy danh sách toàn bộ các lớp danh nghĩa (lớp sinh hoạt) trong trường.
   * Cách hoạt động: Gửi request GET tới `/nominal-classes` và trả về mảng `NominalClassDto[]`.
   * @author baodang96
   */
  async getNominalClasses(): Promise<NominalClassDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách các lớp danh nghĩa
    const res = await api.get<NominalClassDto[]>('/nominal-classes');
    return res.data;
  },

  /**
   * Tạo mới một lớp danh nghĩa (lớp sinh hoạt), có thể gắn với một khoa quản lý.
   * Cách hoạt động: Nhận tên lớp `name` và mã khoa tùy chọn `departmentId`, gửi request POST tới `/nominal-classes`
   * và trả về đối tượng `NominalClassDto` vừa tạo thành công.
   * @author baodang96
   */
  async createNominalClass(name: string, departmentId?: string): Promise<NominalClassDto> {
    // Biến cục bộ lưu phản hồi HTTP sau khi tạo mới lớp danh nghĩa
    const res = await api.post<NominalClassDto>('/nominal-classes', { name, departmentId });
    return res.data;
  },

  /**
   * Lấy danh sách các học kỳ trong hệ thống.
   * Cách hoạt động: Nhận cờ `includeFuture` (mặc định `false` - chỉ lấy học kỳ hiện tại/đã qua, nếu `true` lấy cả học kỳ tương lai),
   * gửi request GET tới `/semesters` với query param `includeFuture` và trả về mảng `SemesterDto[]`.
   * @author baodang96
   */
  async getSemesters(includeFuture: boolean = false): Promise<SemesterDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách học kỳ từ server
    const res = await api.get<SemesterDto[]>('/semesters', {
      params: { includeFuture }
    });
    return res.data;
  },

  /**
   * Tạo mới một học kỳ với tên học kỳ cùng ngày bắt đầu và ngày kết thúc.
   * Cách hoạt động: Nhận `name`, `startDate` (tùy chọn), `endDate` (tùy chọn), gửi request POST tới `/semesters`
   * và trả về đối tượng `SemesterDto` của học kỳ mới tạo.
   * @author baodang96
   */
  async createSemester(name: string, startDate?: string, endDate?: string): Promise<SemesterDto> {
    // Biến cục bộ lưu phản hồi HTTP sau khi gọi API tạo học kỳ mới
    const res = await api.post<SemesterDto>('/semesters', { name, startDate, endDate });
    return res.data;
  },

  /**
   * Lấy danh sách các nhóm lớp / lớp học phần mà người dùng hiện tại có quyền truy cập.
   * Cách hoạt động: Nhận tham số `includeFuture` (mặc định `true`), gửi request GET tới `/class-groups?includeFuture=${includeFuture}`
   * và trả về mảng `ClassGroupDto[]`.
   * @author baodang96
   */
  async getClassGroups(includeFuture: boolean = true): Promise<ClassGroupDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách các nhóm lớp học phần
    const res = await api.get<ClassGroupDto[]>(`/class-groups?includeFuture=${includeFuture}`);
    return res.data;
  },

  /**
   * Lấy danh sách các khóa học trong hệ thống.
   * Cách hoạt động: Nhận cờ `includeFuture` (mặc định `true`), gửi request GET tới `/courses?includeFuture=${includeFuture}`
   * và trả về mảng `CourseDto[]`.
   * @author baodang96
   */
  async getCourses(includeFuture: boolean = true): Promise<CourseDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách khóa học
    const res = await api.get<CourseDto[]>(`/courses?includeFuture=${includeFuture}`);
    return res.data;
  },

  /**
   * Tạo mới một khóa học với mã khóa học, tên khóa học, học kỳ và tổng số buổi học.
   * Cách hoạt động: Nhận `name`, `code`, `semesterId` (tùy chọn) và `totalSessions` (mặc định 15 buổi),
   * gửi request POST tới `/courses` và trả về đối tượng `CourseDto` vừa tạo.
   * @author baodang96
   */
  async createCourse(name: string, code: string, semesterId?: number, totalSessions: number = 15): Promise<CourseDto> {
    // Biến cục bộ lưu phản hồi HTTP sau khi tạo mới khóa học
    const res = await api.post<CourseDto>('/courses', { name, code, semesterId, totalSessions });
    return res.data;
  },

  /**
   * Lấy danh sách giảng viên trong hệ thống để phân công giảng dạy lớp học phần.
   * Cách hoạt động: Gọi API GET `/lecturers`; nếu API trả về mảng có dữ liệu hợp lệ thì trả về danh sách giảng viên thực tế từ server.
   * Nếu API gặp lỗi hoặc chưa sẵn sàng (rỗng), ghi log cảnh báo ra console và trả về danh sách giảng viên mặc định dự phòng của hệ thống.
   * @author baodang96
   */
  async getLecturers(): Promise<Array<{ id: string; name: string; email: string }>> {
    try {
      // Biến cục bộ lưu phản hồi HTTP chứa danh sách giảng viên từ endpoint /lecturers
      const res = await api.get<Array<{ id: string | number; name: string; email: string }>>('/lecturers');
      if (res.data && res.data.length > 0) {
        return res.data.map((l) => ({
          id: String(l.id),
          name: l.name,
          email: l.email,
        }));
      }
    } catch (e) {
      console.warn('Backend lecturers endpoint unavailable, using system defaults', e);
    }
    return [
      { id: 'usr-lec1-uuid-0000-000000000000', name: 'TS. Nguyễn Văn A', email: 'lecturer@attendance.com' },
      { id: 'usr-lec2-uuid-0000-000000000000', name: 'ThS. Trần Thị Mai', email: 'lecturer2@attendance.com' },
      { id: 'usr-admin-uuid-0000-000000000000', name: 'Admin System', email: 'admin@attendance.com' },
    ];
  },

  /**
   * Tạo nhanh một nhóm lớp học phần gắn với khóa học và giảng viên phụ trách (quyền Admin).
   * Cách hoạt động: Nhận tên lớp `name`, mã khóa học `courseId` và mã giảng viên `lecturerId`,
   * gửi request POST tới `/admin/class-groups` và trả về đối tượng `ClassGroupDto` vừa được tạo.
   * @author baodang96
   */
  async createClassGroup(name: string, courseId?: string, lecturerId?: string): Promise<ClassGroupDto> {
    // Biến cục bộ lưu phản hồi HTTP sau khi tạo mới nhóm lớp học phần
    const res = await api.post<ClassGroupDto>('/admin/class-groups', {
      name,
      courseId,
      lecturerId,
    });
    return res.data;
  },

  /**
   * Tạo mới một lớp học phần đầy đủ thông tin (môn học, học kỳ, giảng viên, tổng số buổi/tiết và danh sách lịch học từng buổi).
   * Cách hoạt động: Nhận đối tượng cấu hình `data` chứa thông tin lớp học phần và mảng lịch các buổi học `lessons`,
   * gửi request POST tới `/admin/class-groups` và trả về đối tượng `ClassGroupDto` đã khởi tạo thành công.
   * @author baodang96
   */
  async createCourseSection(data: {
    name: string;
    subjectId: string;
    semesterId?: number;
    lecturerId?: string;
    totalSessions?: number;
    totalPeriods?: number;
    lessons?: Array<{ lessonDate: string; startPeriod: number; numPeriods: number }>;
  }): Promise<ClassGroupDto> {
    // Biến cục bộ lưu phản hồi HTTP khi tạo lớp học phần kèm lịch học chi tiết
    const res = await api.post<ClassGroupDto>('/admin/class-groups', data);
    return res.data;
  },

  /**
   * Khởi tạo hàng loạt nhiều lớp học phần trong cùng một học kỳ (chỉ dành cho ADMIN, all-or-nothing).
   */
  async createCourseSectionsBulk(payload: {
    semesterId: number;
    acceptStudentScheduleConflicts?: boolean;
    classes: Array<{
      name: string;
      subjectId: number;
      lecturerId: number;
      totalSessions: number;
      totalPeriods: number;
      lessons: Array<{ lessonDate: string; startPeriod: number; numPeriods: number }>;
      students?: Array<{
        studentId?: string;
        name: string;
        email: string;
        gender?: string;
        phone?: string;
        dob?: string;
        classGroupName?: string;
      }>;
    }>;
  }): Promise<{
    createdCount: number;
    totalLessons: number;
    totalStudentsEnrolled: number;
    totalAccountsCreated: number;
    message: string;
    classes: ClassGroupDto[];
  }> {
    const res = await api.post('/admin/class-groups/bulk', payload);
    return res.data;
  },

  async checkLecturerScheduleConflicts(
    classes: Array<{
      rowKey: string;
      className: string;
      lecturerId: number;
      excludeCourseId?: number;
      lessons: Array<{ lessonDate: string; startPeriod: number; numPeriods: number }>;
    }>
  ): Promise<{ hasConflicts: boolean; conflicts: LecturerScheduleConflictDto[] }> {
    const res = await api.post('/admin/schedules/check-lecturer-conflicts', { classes });
    return res.data;
  },

  async checkStudentScheduleConflicts(payload: {
    courseId?: number;
    students?: Array<{
      studentId?: string;
      name: string;
      email: string;
      gender?: string;
      phone?: string;
      dob?: string;
      classGroupName?: string;
    }>;
    classes?: Array<{
      rowKey: string;
      className: string;
      subjectName?: string;
      lessons: Array<{ lessonDate: string; startPeriod: number; numPeriods: number }>;
      students: Array<{
        studentId?: string;
        name: string;
        email: string;
        gender?: string;
        phone?: string;
        dob?: string;
        classGroupName?: string;
      }>;
    }>;
  }): Promise<{ hasConflicts: boolean; conflicts: StudentScheduleConflictDto[] }> {
    const res = await api.post('/students/check-schedule-conflicts', payload);
    return res.data;
  },

  /**
   * Lấy danh mục khung giờ các tiết học tiêu chuẩn trong ngày của nhà trường.
   * Cách hoạt động: Gửi request GET tới `/study-periods` và trả về mảng `StudyPeriodDto[]`.
   * @author baodang96
   */
  async getStudyPeriods(): Promise<StudyPeriodDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách khung giờ các tiết học
    const res = await api.get<StudyPeriodDto[]>('/study-periods');
    return res.data;
  },

  /**
   * Lấy danh sách toàn bộ các buổi học theo lịch trình của một khóa học / lớp học phần cụ thể.
   * Cách hoạt động: Nhận tham số `courseId`, gửi request GET tới `/courses/${courseId}/lessons`
   * và trả về mảng `CourseLessonDto[]` chứa thông tin từng buổi học.
   * @author baodang96
   */
  async getCourseLessons(courseId: string): Promise<CourseLessonDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách các buổi học của lớp học phần
    const res = await api.get<CourseLessonDto[]>(`/courses/${courseId}/lessons`);
    return res.data;
  },

  /**
   * Lấy thời khóa biểu cá nhân của người dùng hiện tại (giảng viên hoặc sinh viên) theo khoảng thời gian hoặc theo lớp học phần.
   * Cách hoạt động: Nhận đối tượng bộ lọc tùy chọn `params` (`from`, `to`, `courseId`),
   * gửi request GET tới `/schedule` kèm query `params` và trả về mảng các buổi học `CourseLessonDto[]`.
   * @author baodang96
   */
  async getMySchedule(params?: { from?: string; to?: string; courseId?: string }): Promise<CourseLessonDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa lịch học cá nhân theo bộ lọc thời gian
    const res = await api.get<CourseLessonDto[]>('/schedule', { params });
    return res.data;
  },

  /**
   * Kiểm tra trạng thái buổi học hiện tại của một lớp học phần để xác định có đang trong giờ học và được phép mở mã QR hay không.
   * Cách hoạt động: Nhận `courseId`, gửi request GET tới `/courses/${courseId}/current-lesson`
   * và trả về đối tượng `CurrentLessonStatusDto` chứa trạng thái buổi học hiện tại hoặc buổi kế tiếp.
   * @author baodang96
   */
  async getCurrentLessonStatus(courseId: string): Promise<CurrentLessonStatusDto> {
    // Biến cục bộ lưu phản hồi HTTP chứa thông tin trạng thái buổi học hiện thời của lớp
    const res = await api.get<CurrentLessonStatusDto>(`/courses/${courseId}/current-lesson`);
    return res.data;
  },

  /**
   * Cập nhật lại ngày học và tiết bắt đầu cho một buổi học cụ thể trong lớp học phần (quyền Admin).
   * Cách hoạt động: Nhận `courseId`, `lessonId` và đối tượng `data` chứa `lessonDate` cùng `startPeriod` mới,
   * gửi request PUT tới `/admin/courses/${courseId}/lessons/${lessonId}` và trả về danh sách buổi học `CourseLessonDto[]` sau khi cập nhật.
   * @author baodang96
   */
  async updateCourseLesson(
    courseId: string,
    lessonId: number,
    data: { lessonDate: string; startPeriod: number }
  ): Promise<CourseLessonDto[]> {
    // Biến cục bộ lưu phản hồi HTTP sau khi cập nhật lịch buổi học
    const res = await api.put<CourseLessonDto[]>(`/admin/courses/${courseId}/lessons/${lessonId}`, data);
    return res.data;
  },

  /**
   * Lấy danh sách tất cả sinh viên đã đăng ký trong một nhóm lớp học phần.
   * Cách hoạt động: Nhận `classGroupId`, gửi request GET tới `/class-groups/${classGroupId}/students`
   * và trả về mảng `StudentDto[]` chứa thông tin sinh viên cùng thống kê chuyên cần.
   * @author baodang96
   */
  async getClassGroupStudents(classGroupId: string): Promise<StudentDto[]> {
    // Biến cục bộ lưu phản hồi HTTP chứa danh sách sinh viên của lớp học phần
    const res = await api.get<StudentDto[]>(`/class-groups/${classGroupId}/students`);
    return res.data;
  },

  /**
   * Kiểm tra hàng loạt danh sách sinh viên (từ file import) xem những sinh viên nào đã tồn tại hoặc chưa tồn tại trong hệ thống.
   * Cách hoạt động: Nhận mảng thông tin sinh viên `students`, gửi request POST tới `/students/check-existence`
   * và trả về đối tượng thống kê tổng số lượng (`total`), danh sách đã có tài khoản (`existing`) và chưa có tài khoản (`nonExistent`).
   * @author baodang96
   */
  async checkStudentsExistence(students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>): Promise<{
    total: number;
    existing: any[];
    nonExistent: any[];
  }> {
    // Biến cục bộ lưu phản hồi HTTP kết quả đối chiếu sự tồn tại của danh sách sinh viên
    const res = await api.post('/students/check-existence', students);
    return res.data;
  },

  /**
   * Đăng ký và khởi tạo tài khoản hàng loạt cho danh sách sinh viên mới vào hệ thống.
   * Cách hoạt động: Nhận mảng hồ sơ sinh viên `students`, gửi request POST tới `/students/register-batch`
   * và trả về kết quả số lượng tài khoản đã import (`importedCount`), số lượng đã ghi danh (`enrolledCount`) kèm thông báo `message`.
   * @author baodang96
   */
  async registerStudentsBatch(students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>): Promise<{
    importedCount: number;
    enrolledCount: number;
    message: string;
  }> {
    // Biến cục bộ lưu phản hồi HTTP kết quả đăng ký hàng loạt sinh viên vào hệ thống
    const res = await api.post('/students/register-batch', students);
    return res.data;
  },

  /**
   * Thêm danh sách sinh viên vào một lớp học phần cụ thể.
   * Cách hoạt động: Nhận `classGroupId` và mảng thông tin sinh viên `students`,
   * gửi request POST tới `/class-groups/${classGroupId}/students` và trả về dữ liệu kết quả ghi danh từ server.
   * @author baodang96
   */
  async addStudentsToClassGroup(
    classGroupId: string,
    students: Array<{ studentId: string; name: string; email: string; gender?: string; phone?: string; dob?: string; classGroupName?: string }>,
    acceptScheduleConflicts: boolean = false
  ) {
    // Biến cục bộ lưu phản hồi HTTP sau khi thêm danh sách sinh viên vào lớp học phần
    const res = await api.post(`/class-groups/${classGroupId}/students`, students, {
      params: { acceptScheduleConflicts },
    });
    return res.data;
  },

  /**
   * Cập nhật thông tin cá nhân hoặc trạng thái cấm thi của một sinh viên trong phạm vi lớp học phần.
   * Cách hoạt động: Nhận `classGroupId`, `studentId` và đối tượng `data` chứa các trường cần sửa (`name`, `email`, `gender`, `examBanned`),
   * gửi request PUT tới `/class-groups/${classGroupId}/students/${studentId}` và trả về dữ liệu phản hồi sau cập nhật.
   * @author baodang96
   */
  async updateStudentInClass(
    classGroupId: string,
    studentId: string,
    data: { name?: string; email?: string; gender?: string; examBanned?: boolean }
  ) {
    // Biến cục bộ lưu phản hồi HTTP sau khi cập nhật thông tin sinh viên trong lớp học phần
    const res = await api.put(`/class-groups/${classGroupId}/students/${studentId}`, data);
    return res.data;
  },

  /**
   * Xóa (hủy ghi danh) một sinh viên ra khỏi lớp học phần.
   * Cách hoạt động: Nhận `classGroupId` và `studentId`, gửi request DELETE tới `/class-groups/${classGroupId}/students/${studentId}`
   * và trả về kết quả phản hồi từ Backend.
   * @author baodang96
   */
  async removeStudentFromClass(classGroupId: string, studentId: string) {
    // Biến cục bộ lưu phản hồi HTTP sau khi xóa sinh viên khỏi lớp học phần
    const res = await api.delete(`/class-groups/${classGroupId}/students/${studentId}`);
    return res.data;
  },
};

