package com.example.attendance.dto;

import java.util.List;

/**
 * DTO chứa dữ liệu báo cáo thống kê tổng hợp tình hình điểm danh của một lớp học phần,
 * bao gồm các chỉ số chuyên cần chung của cả lớp và danh sách tóm tắt từng phiên điểm danh.
 * Tác giả: baodang96
 */
public class ReportResponse {
    // Mã định danh của nhóm lớp / lớp học phần được thống kê báo cáo
    private String classGroupId;
    // Tên hiển thị của nhóm lớp / lớp học phần
    private String classGroupName;
    // Tên môn học gắn với lớp học phần
    private String courseName;
    // Mã học phần / mã môn học
    private String courseCode;
    // Học kỳ diễn ra lớp học phần (ví dụ: HK1 2026-2027)
    private String semester;
    // Họ và tên giảng viên phụ trách lớp học phần
    private String lecturerName;
    // Tổng số phiên điểm danh thực tế đã được giảng viên tổ chức cho lớp học phần
    private long totalSessions;
    // Tổng số buổi học theo kế hoạch toàn khóa của môn học
    private long courseTotalSessions;
    // Tổng số sinh viên đăng ký theo học trong lớp học phần
    private long totalEnrolled;
    // Số lượng sinh viên đang nằm trong diện cảnh báo học vụ do vắng quá ngưỡng quy định
    private long warningStudentCount;
    // Tỷ lệ phần trăm đi học trung bình của toàn bộ lớp học phần qua các phiên điểm danh
    private double averageAttendancePercent;
    // Danh sách thông tin tóm tắt kết quả điểm danh của từng phiên học trong lớp
    private List<SessionSummary> sessions;

    /**
     * Khởi tạo đối tượng ReportResponse mặc định không tham số.
     * Tác giả: baodang96
     */
    public ReportResponse() {}

    /**
     * Lấy mã định danh của lớp học phần.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupId.
     * Tác giả: baodang96
     */
    public String getClassGroupId() { return classGroupId; }

    /**
     * Thiết lập mã định danh cho lớp học phần.
     * Nhận tham số đầu vào classGroupId và gán cho thuộc tính classGroupId.
     * Tác giả: baodang96
     */
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    /**
     * Lấy tên hiển thị của lớp học phần.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupName.
     * Tác giả: baodang96
     */
    public String getClassGroupName() { return classGroupName; }

    /**
     * Cập nhật tên hiển thị cho lớp học phần.
     * Nhận tham số đầu vào classGroupName và gán cho thuộc tính classGroupName.
     * Tác giả: baodang96
     */
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    /**
     * Lấy tên môn học của lớp học phần.
     * Không nhận tham số đầu vào, trả về chuỗi courseName.
     * Tác giả: baodang96
     */
    public String getCourseName() { return courseName; }

    /**
     * Cập nhật tên môn học cho lớp học phần.
     * Nhận tham số đầu vào courseName và gán cho thuộc tính courseName.
     * Tác giả: baodang96
     */
    public void setCourseName(String courseName) { this.courseName = courseName; }

    /**
     * Lấy mã môn học / mã học phần.
     * Không nhận tham số đầu vào, trả về chuỗi courseCode.
     * Tác giả: baodang96
     */
    public String getCourseCode() { return courseCode; }

    /**
     * Cập nhật mã môn học / mã học phần.
     * Nhận tham số đầu vào courseCode và gán cho thuộc tính courseCode.
     * Tác giả: baodang96
     */
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    /**
     * Lấy thông tin học kỳ của lớp học phần.
     * Không nhận tham số đầu vào, trả về chuỗi semester.
     * Tác giả: baodang96
     */
    public String getSemester() { return semester; }

    /**
     * Cập nhật thông tin học kỳ cho lớp học phần.
     * Nhận tham số đầu vào semester và gán cho thuộc tính semester.
     * Tác giả: baodang96
     */
    public void setSemester(String semester) { this.semester = semester; }

    public String getLecturerName() { return lecturerName; }

    public void setLecturerName(String lecturerName) { this.lecturerName = lecturerName; }

    /**
     * Lấy tổng số phiên điểm danh đã thực hiện của lớp.
     * Không nhận tham số đầu vào, trả về giá trị long totalSessions.
     * Tác giả: baodang96
     */
    public long getTotalSessions() { return totalSessions; }

    /**
     * Thiết lập tổng số phiên điểm danh đã thực hiện của lớp.
     * Nhận tham số đầu vào totalSessions kiểu long và gán cho thuộc tính totalSessions.
     * Tác giả: baodang96
     */
    public void setTotalSessions(long totalSessions) { this.totalSessions = totalSessions; }

    /**
     * Lấy tổng số buổi học theo kế hoạch của toàn khóa học.
     * Không nhận tham số đầu vào, trả về giá trị long courseTotalSessions.
     * Tác giả: baodang96
     */
    public long getCourseTotalSessions() { return courseTotalSessions; }

    /**
     * Thiết lập tổng số buổi học theo kế hoạch của toàn khóa học.
     * Nhận tham số đầu vào courseTotalSessions kiểu long và gán cho thuộc tính courseTotalSessions.
     * Tác giả: baodang96
     */
    public void setCourseTotalSessions(long courseTotalSessions) { this.courseTotalSessions = courseTotalSessions; }

    /**
     * Lấy tổng sĩ số sinh viên đăng ký trong lớp học phần.
     * Không nhận tham số đầu vào, trả về giá trị long totalEnrolled.
     * Tác giả: baodang96
     */
    public long getTotalEnrolled() { return totalEnrolled; }

    /**
     * Thiết lập tổng sĩ số sinh viên đăng ký trong lớp học phần.
     * Nhận tham số đầu vào totalEnrolled kiểu long và gán cho thuộc tính totalEnrolled.
     * Tác giả: baodang96
     */
    public void setTotalEnrolled(long totalEnrolled) { this.totalEnrolled = totalEnrolled; }

    /**
     * Lấy số lượng sinh viên bị cảnh báo vắng học của lớp.
     * Không nhận tham số đầu vào, trả về giá trị long warningStudentCount.
     * Tác giả: baodang96
     */
    public long getWarningStudentCount() { return warningStudentCount; }

    /**
     * Thiết lập số lượng sinh viên bị cảnh báo vắng học của lớp.
     * Nhận tham số đầu vào warningStudentCount kiểu long và gán cho thuộc tính warningStudentCount.
     * Tác giả: baodang96
     */
    public void setWarningStudentCount(long warningStudentCount) { this.warningStudentCount = warningStudentCount; }

    /**
     * Lấy tỷ lệ phần trăm chuyên cần trung bình của lớp học phần.
     * Không nhận tham số đầu vào, trả về giá trị double averageAttendancePercent.
     * Tác giả: baodang96
     */
    public double getAverageAttendancePercent() { return averageAttendancePercent; }

    /**
     * Thiết lập tỷ lệ phần trăm chuyên cần trung bình của lớp học phần.
     * Nhận tham số đầu vào averageAttendancePercent kiểu double và gán cho thuộc tính averageAttendancePercent.
     * Tác giả: baodang96
     */
    public void setAverageAttendancePercent(double averageAttendancePercent) { this.averageAttendancePercent = averageAttendancePercent; }

    /**
     * Lấy danh sách tóm tắt kết quả điểm danh của từng phiên học.
     * Không nhận tham số đầu vào, trả về danh sách các đối tượng SessionSummary.
     * Tác giả: baodang96
     */
    public List<SessionSummary> getSessions() { return sessions; }

    /**
     * Thiết lập danh sách tóm tắt kết quả điểm danh của từng phiên học.
     * Nhận tham số đầu vào sessions là danh sách các đối tượng SessionSummary và gán cho thuộc tính sessions.
     * Tác giả: baodang96
     */
    public void setSessions(List<SessionSummary> sessions) { this.sessions = sessions; }

    /**
     * Lớp tĩnh nội bộ biểu diễn thông tin thống kê tóm tắt của một phiên điểm danh cụ thể trong báo cáo lớp học.
     * Tác giả: baodang96
     */
    public static class SessionSummary {
        // Mã định danh duy nhất của phiên điểm danh
        private String sessionId;
        // Số thứ tự của buổi học trong tiến độ môn học (ví dụ: buổi 1, buổi 2)
        private Integer lessonOrder;
        // Ngày diễn ra buổi học theo lịch (dạng chuỗi định dạng ngày)
        private String lessonDate;
        // Thời điểm thực tế giảng viên bắt đầu mở phiên điểm danh (dạng chuỗi ISO/định dạng thời gian)
        private String startedAt;
        // Số lượng sinh viên đã có mặt điểm danh hợp lệ trong phiên này
        private long attendedCount;
        // Tổng sĩ số sinh viên của lớp tại thời điểm diễn ra phiên điểm danh
        private long enrolledCount;
        // Tỷ lệ phần trăm sinh viên có mặt trong phiên điểm danh này
        private double attendancePercent;

        /**
         * Khởi tạo đối tượng SessionSummary mặc định không tham số.
         * Tác giả: baodang96
         */
        public SessionSummary() {}

        /**
         * Lấy mã định danh của phiên điểm danh.
         * Không nhận tham số đầu vào, trả về chuỗi sessionId.
         * Tác giả: baodang96
         */
        public String getSessionId() { return sessionId; }

        /**
         * Thiết lập mã định danh cho phiên điểm danh.
         * Nhận tham số đầu vào sessionId và gán cho thuộc tính sessionId.
         * Tác giả: baodang96
         */
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }

        /**
         * Lấy số thứ tự buổi học của phiên điểm danh.
         * Không nhận tham số đầu vào, trả về giá trị Integer lessonOrder.
         * Tác giả: baodang96
         */
        public Integer getLessonOrder() { return lessonOrder; }

        /**
         * Thiết lập số thứ tự buổi học cho phiên điểm danh.
         * Nhận tham số đầu vào lessonOrder kiểu Integer và gán cho thuộc tính lessonOrder.
         * Tác giả: baodang96
         */
        public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

        /**
         * Lấy ngày diễn ra buổi học của phiên điểm danh.
         * Không nhận tham số đầu vào, trả về chuỗi lessonDate.
         * Tác giả: baodang96
         */
        public String getLessonDate() { return lessonDate; }

        /**
         * Cập nhật ngày diễn ra buổi học cho phiên điểm danh.
         * Nhận tham số đầu vào lessonDate và gán cho thuộc tính lessonDate.
         * Tác giả: baodang96
         */
        public void setLessonDate(String lessonDate) { this.lessonDate = lessonDate; }

        /**
         * Lấy thời điểm bắt đầu mở phiên điểm danh.
         * Không nhận tham số đầu vào, trả về chuỗi startedAt.
         * Tác giả: baodang96
         */
        public String getStartedAt() { return startedAt; }

        /**
         * Cập nhật thời điểm bắt đầu mở phiên điểm danh.
         * Nhận tham số đầu vào startedAt và gán cho thuộc tính startedAt.
         * Tác giả: baodang96
         */
        public void setStartedAt(String startedAt) { this.startedAt = startedAt; }

        /**
         * Lấy số lượng sinh viên đã điểm danh có mặt trong phiên.
         * Không nhận tham số đầu vào, trả về giá trị long attendedCount.
         * Tác giả: baodang96
         */
        public long getAttendedCount() { return attendedCount; }

        /**
         * Thiết lập số lượng sinh viên đã điểm danh có mặt trong phiên.
         * Nhận tham số đầu vào attendedCount kiểu long và gán cho thuộc tính attendedCount.
         * Tác giả: baodang96
         */
        public void setAttendedCount(long attendedCount) { this.attendedCount = attendedCount; }

        /**
         * Lấy tổng sĩ số sinh viên đăng ký của lớp trong phiên điểm danh.
         * Không nhận tham số đầu vào, trả về giá trị long enrolledCount.
         * Tác giả: baodang96
         */
        public long getEnrolledCount() { return enrolledCount; }

        /**
         * Thiết lập tổng sĩ số sinh viên đăng ký của lớp trong phiên điểm danh.
         * Nhận tham số đầu vào enrolledCount kiểu long và gán cho thuộc tính enrolledCount.
         * Tác giả: baodang96
         */
        public void setEnrolledCount(long enrolledCount) { this.enrolledCount = enrolledCount; }

        /**
         * Lấy tỷ lệ phần trăm sinh viên đi học của phiên điểm danh.
         * Không nhận tham số đầu vào, trả về giá trị double attendancePercent.
         * Tác giả: baodang96
         */
        public double getAttendancePercent() { return attendancePercent; }

        /**
         * Thiết lập tỷ lệ phần trăm sinh viên đi học của phiên điểm danh.
         * Nhận tham số đầu vào attendancePercent kiểu double và gán cho thuộc tính attendancePercent.
         * Tác giả: baodang96
         */
        public void setAttendancePercent(double attendancePercent) { this.attendancePercent = attendancePercent; }
    }
}
