package com.example.attendance.dto;

import java.util.List;

/**
 * DTO chứa dữ liệu thống kê tổng hợp điểm chuyên cần của một nhóm lớp/lớp học phần qua các buổi học.
 * Tác giả: baodang96
 * @author baodang96
 */
public class ClassScoreStatistics {
    // Biến lưu mã định danh của nhóm lớp học phần được thống kê điểm
    private String classGroupId;
    // Biến lưu tên hiển thị của nhóm lớp học phần
    private String classGroupName;
    // Biến lưu tên môn học hoặc lớp học phần tương ứng
    private String courseName;
    // Biến cờ cho biết tính năng chấm điểm chuyên cần tự động có đang được bật cho lớp này hay không
    private Boolean scoringEnabled;
    // Biến lưu điểm chuyên cần trung bình tổng thể của cả lớp trên tất cả các phiên điểm danh
    private Double overallAverageScore;
    // Biến lưu danh sách dữ liệu thống kê điểm chi tiết theo từng phiên điểm danh của lớp
    private List<SessionScoreStat> sessionStatistics;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ tạo đối tượng thống kê điểm lớp học và tuần tự hóa JSON.
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassScoreStatistics() {}

    /**
     * Phương thức lấy mã định danh nhóm lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi classGroupId của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getClassGroupId() { return classGroupId; }

    /**
     * Phương thức thiết lập mã định danh nhóm lớp học phần.
     * Hoạt động: Nhận tham số classGroupId kiểu String và gán vào thuộc tính classGroupId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    /**
     * Phương thức lấy tên nhóm lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên nhóm lớp lưu trong thuộc tính classGroupName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getClassGroupName() { return classGroupName; }

    /**
     * Phương thức thiết lập tên nhóm lớp học phần.
     * Hoạt động: Nhận tham số classGroupName kiểu String và gán vào thuộc tính classGroupName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    /**
     * Phương thức lấy tên môn học/lớp học phần.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên lớp học phần lưu trong thuộc tính courseName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getCourseName() { return courseName; }

    /**
     * Phương thức thiết lập tên môn học/lớp học phần.
     * Hoạt động: Nhận tham số courseName kiểu String và gán vào thuộc tính courseName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseName(String courseName) { this.courseName = courseName; }

    /**
     * Phương thức lấy trạng thái bật/tắt tính điểm chuyên cần của lớp.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Boolean lưu trong thuộc tính scoringEnabled.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getScoringEnabled() { return scoringEnabled; }

    /**
     * Phương thức thiết lập trạng thái bật/tắt tính điểm chuyên cần của lớp.
     * Hoạt động: Nhận tham số scoringEnabled kiểu Boolean và gán vào thuộc tính scoringEnabled của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setScoringEnabled(Boolean scoringEnabled) { this.scoringEnabled = scoringEnabled; }

    /**
     * Phương thức lấy điểm chuyên cần trung bình tổng thể của cả lớp.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính overallAverageScore.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getOverallAverageScore() { return overallAverageScore; }

    /**
     * Phương thức thiết lập điểm chuyên cần trung bình tổng thể của cả lớp.
     * Hoạt động: Nhận tham số overallAverageScore kiểu Double và gán vào thuộc tính overallAverageScore của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setOverallAverageScore(Double overallAverageScore) { this.overallAverageScore = overallAverageScore; }

    /**
     * Phương thức lấy danh sách thống kê điểm theo từng phiên điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về danh sách các đối tượng SessionScoreStat lưu trong thuộc tính sessionStatistics.
     * Tác giả: baodang96
     * @author baodang96
     */
    public List<SessionScoreStat> getSessionStatistics() { return sessionStatistics; }

    /**
     * Phương thức thiết lập danh sách thống kê điểm theo từng phiên điểm danh.
     * Hoạt động: Nhận danh sách sessionStatistics chứa các phần tử SessionScoreStat và gán vào thuộc tính sessionStatistics của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionStatistics(List<SessionScoreStat> sessionStatistics) { this.sessionStatistics = sessionStatistics; }

    /**
     * Lớp tĩnh bên trong biểu diễn thông tin thống kê điểm chuyên cần của một phiên điểm danh cụ thể.
     * Tác giả: baodang96
     * @author baodang96
     */
    public static class SessionScoreStat {
        // Biến lưu mã định danh của phiên điểm danh
        private String sessionId;
        // Biến lưu chuỗi thời gian bắt đầu phiên điểm danh
        private String startedAt;
        // Biến lưu điểm chuyên cần trung bình của sinh viên trong phiên điểm danh này
        private Double averageScore;
        // Biến lưu tổng số lượng sinh viên được tính điểm trong phiên điểm danh này
        private long totalStudents;
        // Biến lưu số thứ tự của buổi học/phiên điểm danh trong tiến trình môn học
        private Integer sessionNumber;

        /**
         * Hàm khởi tạo mặc định không tham số cho đối tượng thống kê điểm từng phiên học.
         * Tác giả: baodang96
         * @author baodang96
         */
        public SessionScoreStat() {}

        /**
         * Phương thức lấy mã định danh của phiên điểm danh.
         * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi sessionId của phiên học.
         * Tác giả: baodang96
         * @author baodang96
         */
        public String getSessionId() { return sessionId; }

        /**
         * Phương thức thiết lập mã định danh cho phiên điểm danh.
         * Hoạt động: Nhận tham số sessionId kiểu String và gán vào thuộc tính sessionId của đối tượng, không trả về kết quả.
         * Tác giả: baodang96
         * @author baodang96
         */
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }

        /**
         * Phương thức lấy chuỗi thời gian bắt đầu của phiên điểm danh.
         * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi thời gian lưu trong thuộc tính startedAt.
         * Tác giả: baodang96
         * @author baodang96
         */
        public String getStartedAt() { return startedAt; }

        /**
         * Phương thức thiết lập chuỗi thời gian bắt đầu của phiên điểm danh.
         * Hoạt động: Nhận tham số startedAt kiểu String và gán vào thuộc tính startedAt của đối tượng, không trả về kết quả.
         * Tác giả: baodang96
         * @author baodang96
         */
        public void setStartedAt(String startedAt) { this.startedAt = startedAt; }

        /**
         * Phương thức lấy điểm trung bình của phiên điểm danh.
         * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính averageScore.
         * Tác giả: baodang96
         * @author baodang96
         */
        public Double getAverageScore() { return averageScore; }

        /**
         * Phương thức thiết lập điểm trung bình cho phiên điểm danh.
         * Hoạt động: Nhận tham số averageScore kiểu Double và gán vào thuộc tính averageScore của đối tượng, không trả về kết quả.
         * Tác giả: baodang96
         * @author baodang96
         */
        public void setAverageScore(Double averageScore) { this.averageScore = averageScore; }

        /**
         * Phương thức lấy tổng số sinh viên có bản ghi điểm trong phiên điểm danh.
         * Hoạt động: Không nhận tham số đầu vào, trả về số nguyên kiểu long lưu trong thuộc tính totalStudents.
         * Tác giả: baodang96
         * @author baodang96
         */
        public long getTotalStudents() { return totalStudents; }

        /**
         * Phương thức thiết lập tổng số sinh viên có bản ghi điểm trong phiên điểm danh.
         * Hoạt động: Nhận tham số totalStudents kiểu long và gán vào thuộc tính totalStudents của đối tượng, không trả về kết quả.
         * Tác giả: baodang96
         * @author baodang96
         */
        public void setTotalStudents(long totalStudents) { this.totalStudents = totalStudents; }

        /**
         * Phương thức lấy số thứ tự của phiên điểm danh.
         * Hoạt động: Không nhận tham số đầu vào, trả về số thứ tự kiểu Integer lưu trong thuộc tính sessionNumber.
         * Tác giả: baodang96
         * @author baodang96
         */
        public Integer getSessionNumber() { return sessionNumber; }

        /**
         * Phương thức thiết lập số thứ tự cho phiên điểm danh.
         * Hoạt động: Nhận tham số sessionNumber kiểu Integer và gán vào thuộc tính sessionNumber của đối tượng, không trả về kết quả.
         * Tác giả: baodang96
         * @author baodang96
         */
        public void setSessionNumber(Integer sessionNumber) { this.sessionNumber = sessionNumber; }
    }
}
