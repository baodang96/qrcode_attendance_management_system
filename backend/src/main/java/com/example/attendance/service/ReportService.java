package com.example.attendance.service;

import com.example.attendance.config.CacheNames;
import com.example.attendance.dto.ReportResponse;
import com.example.attendance.entity.Course;
import com.example.attendance.entity.ClassSession;
import com.example.attendance.entity.SessionStatus;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

/**
 * Dịch vụ tổng hợp báo cáo và thống kê chuyên cần theo lớp học phần, theo giảng viên phụ trách hoặc toàn hệ thống.
 * Tính toán tỷ lệ đi học trung bình, thống kê từng phiên đã đóng và số lượng sinh viên thuộc diện cảnh báo cấm thi.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Service
public class ReportService {

    // Repository truy vấn thông tin lớp học phần (Course)
    private final CourseRepository courseRepository;
    // Repository truy vấn danh sách các phiên điểm danh (ClassSession) của lớp học phần
    private final ClassSessionRepository sessionRepository;
    // Repository đếm số lượt điểm danh hợp lệ của sinh viên trong từng phiên hoặc toàn khóa học
    private final AttendanceRecordRepository attendanceRecordRepository;
    // Repository truy vấn danh sách sinh viên đăng ký học phần và trạng thái cấm thi
    private final StudentEnrollmentRepository enrollmentRepository;

    /**
     * Khởi tạo ReportService với các repository cần thiết để truy xuất dữ liệu lớp học, phiên học, điểm danh và đăng ký học phần.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ReportService(CourseRepository courseRepository,
                         ClassSessionRepository sessionRepository,
                         AttendanceRecordRepository attendanceRecordRepository,
                         StudentEnrollmentRepository enrollmentRepository) {
        this.courseRepository = courseRepository;
        this.sessionRepository = sessionRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.enrollmentRepository = enrollmentRepository;
    }

    /**
     * Tạo báo cáo thống kê điểm danh chi tiết cho một lớp học phần cụ thể dựa trên ID lớp (classGroupId).
     * Cách hoạt động:
     * 1. Chuyển đổi classGroupId sang kiểu Long và tải thông tin lớp học phần Course (ném ResourceNotFoundException nếu không tồn tại).
     * 2. Lọc các phiên điểm danh đã đóng (CLOSED) của lớp và sắp xếp tăng dần theo thứ tự buổi học (lessonOrder), dự phòng theo thời gian bắt đầu (startedAt).
     * 3. Với mỗi phiên đã đóng, đếm số sinh viên có mặt hợp lệ và tính phần trăm chuyên cần để tạo danh sách SessionSummary, từ đó tính tỷ lệ chuyên cần trung bình toàn lớp.
     * 4. Duyệt danh sách sinh viên đăng ký lớp để đếm số sinh viên bị cấm thi hoặc có tỷ lệ an toàn chuyên cần dưới ngưỡng 80 phần trăm.
     * 5. Đóng gói toàn bộ số liệu thống kê và thông tin môn học/học kỳ vào đối tượng ReportResponse để trả về.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Cacheable(value = CacheNames.CLASS_REPORTS, key = "#classGroupId", condition = "#classGroupId != null")
    public ReportResponse getReportForClassGroup(String classGroupId) {
        // Mã định danh lớp học phần dạng số nguyên được phân tích từ tham số chuỗi đầu vào
        Long cid = parseLong(classGroupId);
        if (cid == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }
        // Thực thể lớp học phần được truy vấn từ cơ sở dữ liệu để lấy thông tin môn học, học kỳ và tổng số buổi
        Course course = courseRepository.findById(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId));

        // Danh sách các phiên điểm danh đã kết thúc (CLOSED) của lớp học phần, sắp xếp theo thứ tự buổi học tăng dần
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid)
                .stream()
                .filter(session -> session.getStatus() == SessionStatus.CLOSED)
                .sorted(java.util.Comparator
                        .comparing((ClassSession s) -> s.getLesson() != null && s.getLesson().getLessonOrder() != null
                                ? s.getLesson().getLessonOrder() : Integer.MAX_VALUE)
                        .thenComparing(ClassSession::getStartedAt, java.util.Comparator.nullsLast(java.util.Comparator.naturalOrder())))
                .collect(Collectors.toList());
        // Danh sách các bản ghi đăng ký học phần của toàn bộ sinh viên trong lớp
        var enrollments = enrollmentRepository.findByCourseId(cid);
        // Tổng sĩ số sinh viên đã đăng ký tham gia lớp học phần này
        long enrolledCount = enrollments.size();

        // Danh sách tóm tắt kết quả điểm danh của từng phiên học đã đóng
        List<ReportResponse.SessionSummary> sessionSummaries = sessions.stream()
                .map(session -> {
                    // Số lượng sinh viên đã điểm danh hợp lệ trong phiên học đang xét
                    long attended = attendanceRecordRepository.countVerifiedBySessionId(session.getId());
                    // Tỷ lệ phần trăm sinh viên đi học của phiên đang xét trên tổng sĩ số lớp
                    double percent = enrolledCount > 0 ? (attended * 100.0 / enrolledCount) : 0;

                    // Đối tượng DTO lưu thông tin thống kê tóm tắt của một phiên điểm danh
                    ReportResponse.SessionSummary summary = new ReportResponse.SessionSummary();
                    summary.setSessionId(session.getId() != null ? session.getId().toString() : null);
                    if (session.getLesson() != null) {
                        summary.setLessonOrder(session.getLesson().getLessonOrder());
                        summary.setLessonDate(session.getLesson().getLessonDate() != null ? session.getLesson().getLessonDate().toString() : null);
                    }
                    summary.setStartedAt(session.getStartedAt().toString());
                    summary.setAttendedCount(attended);
                    summary.setEnrolledCount(enrolledCount);
                    summary.setAttendancePercent(Math.round(percent * 100.0) / 100.0);
                    return summary;
                })
                .collect(Collectors.toList());

        // Tỷ lệ phần trăm đi học trung bình cộng qua tất cả các phiên điểm danh đã đóng của lớp
        double averagePercent = sessionSummaries.stream()
                .mapToDouble(ReportResponse.SessionSummary::getAttendancePercent)
                .average()
                .orElse(0);

        // Số lượng sinh viên thuộc diện cảnh báo học vụ hoặc đã bị đánh dấu cấm thi trong lớp
        long warningCount = 0;
        // Tổng số buổi học theo kế hoạch của môn học (mặc định là 15 buổi nếu chưa cấu hình)
        int courseTotalSessions = (course.getTotalSessions() != null && course.getTotalSessions() > 0)
                ? course.getTotalSessions()
                : 15;

        if (!enrollments.isEmpty()) {
            // Tổng số buổi điểm danh thực tế đã được tổ chức và đóng lại tính đến thời điểm hiện tại
            final long totalConductedSessions = sessions.size();
            warningCount = enrollments.stream().filter(e -> {
                if (Boolean.TRUE.equals(e.getExamBanned())) {
                    return true;
                }
                if (totalConductedSessions == 0) {
                    return false;
                }
                // Số buổi mà sinh viên đang xét đã điểm danh hợp lệ trong lớp học phần này
                long studentAttended = attendanceRecordRepository.countVerifiedByStudentIdAndClassGroupId(e.getStudent().getId(), cid);
                // Số buổi sinh viên đã vắng mặt tính trên tổng số phiên đã diễn ra
                long missedSessions = Math.max(0, totalConductedSessions - studentAttended);
                // Tỉ lệ chuyên cần an toàn còn lại của sinh viên tính trên tổng số buổi toàn khóa học
                double safetyRate = Math.max(0.0, Math.round(((courseTotalSessions - missedSessions) * 100.0) / courseTotalSessions));
                // Đồng bộ ngưỡng cảnh báo cấm thi < 80% với Frontend
                return safetyRate < 80.0;
            }).count();
        }

        // Đối tượng DTO báo cáo tổng hợp cuối cùng của lớp học phần để trả về cho client
        ReportResponse report = new ReportResponse();
        report.setClassGroupId(course.getId() != null ? course.getId().toString() : null);
        report.setClassGroupName(course.getName());
        report.setCourseName(course.getSubject() != null ? course.getSubject().getName() : "");
        report.setCourseCode(course.getSubject() != null ? course.getSubject().getCode() : "");
        if (course.getSemester() != null) {
            report.setSemester(course.getSemester().getName());
        }
        if (course.getLecturer() != null) {
            report.setLecturerName(course.getLecturer().getName());
        }
        report.setTotalSessions(sessions.size());
        report.setCourseTotalSessions(courseTotalSessions);
        report.setTotalEnrolled(enrolledCount);
        report.setWarningStudentCount(warningCount);
        report.setAverageAttendancePercent(Math.round(averagePercent * 100.0) / 100.0);
        report.setSessions(sessionSummaries);

        return report;
    }

    /**
     * Lấy danh sách báo cáo chuyên cần của tất cả các lớp học phần do một giảng viên cụ thể phụ trách.
     * Cách hoạt động: Phân tích chuỗi lecturerId sang kiểu Long, truy vấn các lớp Course của giảng viên đó và gọi getReportForClassGroup cho từng lớp.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Cacheable(value = CacheNames.LECTURER_REPORTS, key = "#lecturerId", condition = "#lecturerId != null")
    public List<ReportResponse> getReportsForLecturer(String lecturerId) {
        // ID giảng viên kiểu số nguyên được chuyển đổi từ tham số chuỗi lecturerId
        Long lid = parseLong(lecturerId);
        // Danh sách các lớp học phần được phân công cho giảng viên phụ trách
        List<Course> courses = lid != null ? courseRepository.findByLecturerId(lid) : List.of();
        return courses.stream()
                .map(course -> getReportForClassGroup(String.valueOf(course.getId())))
                .collect(Collectors.toList());
    }

    /**
     * Lấy danh sách báo cáo thống kê chuyên cần của toàn bộ tất cả các lớp học phần có trong hệ thống (dành cho Quản trị viên).
     * Cách hoạt động: Truy vấn toàn bộ danh sách Course từ cơ sở dữ liệu và tổng hợp ReportResponse cho từng lớp học phần.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @Cacheable(value = CacheNames.ALL_REPORTS, key = "'all'")
    public List<ReportResponse> getAllReports() {
        return courseRepository.findAll().stream()
                .map(course -> getReportForClassGroup(String.valueOf(course.getId())))
                .collect(Collectors.toList());
    }

    /**
     * Hàm tiện ích nội bộ chuyển đổi chuỗi ký tự sang số nguyên kiểu Long một cách an toàn.
     * Trả về null nếu chuỗi đầu vào bị null, rỗng hoặc xảy ra ngoại lệ khi ép kiểu số.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    private Long parseLong(String s) {
        if (s == null || s.isBlank()) return null;
        try {
            return Long.parseLong(s.trim());
        } catch (Exception e) {
            return null;
        }
    }
}
