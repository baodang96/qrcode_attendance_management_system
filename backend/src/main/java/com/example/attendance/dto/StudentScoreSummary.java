package com.example.attendance.dto;

import java.util.List;

/**
 * DTO tổng hợp kết quả điểm chuyên cần của một sinh viên trong lớp học phần,
 * bao gồm thông tin định danh sinh viên, danh sách điểm chi tiết từng phiên học, điểm trung bình và tổng điểm.
 * Tác giả: baodang96
 */
public class StudentScoreSummary {
    // Mã định danh hoặc mã số sinh viên
    private String studentId;
    // Họ và tên hiển thị của sinh viên
    private String studentName;
    // Địa chỉ email của sinh viên
    private String studentEmail;
    // Danh sách điểm chuyên cần chi tiết của sinh viên qua từng phiên điểm danh
    private List<AttendanceScoreResponse> sessionScores;
    // Điểm chuyên cần trung bình của sinh viên tính trên các phiên học
    private Double averageScore;
    // Tổng điểm chuyên cần đạt được của sinh viên sau khi áp dụng cấu hình cộng/trừ điểm của lớp
    private Double totalScore;

    /**
     * Khởi tạo đối tượng StudentScoreSummary mặc định không tham số.
     * Tác giả: baodang96
     */
    public StudentScoreSummary() {}

    /**
     * Lấy mã định danh / mã số của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi studentId.
     * Tác giả: baodang96
     */
    public String getStudentId() { return studentId; }

    /**
     * Thiết lập mã định danh / mã số cho sinh viên.
     * Nhận tham số đầu vào studentId và gán cho thuộc tính studentId.
     * Tác giả: baodang96
     */
    public void setStudentId(String studentId) { this.studentId = studentId; }

    /**
     * Lấy họ và tên của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi studentName.
     * Tác giả: baodang96
     */
    public String getStudentName() { return studentName; }

    /**
     * Cập nhật họ và tên cho sinh viên.
     * Nhận tham số đầu vào studentName và gán cho thuộc tính studentName.
     * Tác giả: baodang96
     */
    public void setStudentName(String studentName) { this.studentName = studentName; }

    /**
     * Lấy địa chỉ email của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi studentEmail.
     * Tác giả: baodang96
     */
    public String getStudentEmail() { return studentEmail; }

    /**
     * Cập nhật địa chỉ email cho sinh viên.
     * Nhận tham số đầu vào studentEmail và gán cho thuộc tính studentEmail.
     * Tác giả: baodang96
     */
    public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

    /**
     * Lấy danh sách điểm chuyên cần của từng phiên học đối với sinh viên này.
     * Không nhận tham số đầu vào, trả về danh sách các đối tượng AttendanceScoreResponse.
     * Tác giả: baodang96
     */
    public List<AttendanceScoreResponse> getSessionScores() { return sessionScores; }

    /**
     * Thiết lập danh sách điểm chuyên cần của từng phiên học cho sinh viên.
     * Nhận tham số đầu vào sessionScores là danh sách các đối tượng AttendanceScoreResponse và gán cho thuộc tính sessionScores.
     * Tác giả: baodang96
     */
    public void setSessionScores(List<AttendanceScoreResponse> sessionScores) { this.sessionScores = sessionScores; }

    /**
     * Lấy điểm chuyên cần trung bình của sinh viên.
     * Không nhận tham số đầu vào, trả về giá trị Double averageScore.
     * Tác giả: baodang96
     */
    public Double getAverageScore() { return averageScore; }

    /**
     * Thiết lập điểm chuyên cần trung bình cho sinh viên.
     * Nhận tham số đầu vào averageScore kiểu Double và gán cho thuộc tính averageScore.
     * Tác giả: baodang96
     */
    public void setAverageScore(Double averageScore) { this.averageScore = averageScore; }

    /**
     * Lấy tổng điểm chuyên cần cuối cùng của sinh viên.
     * Không nhận tham số đầu vào, trả về giá trị Double totalScore.
     * Tác giả: baodang96
     */
    public Double getTotalScore() { return totalScore; }

    /**
     * Thiết lập tổng điểm chuyên cần cuối cùng cho sinh viên.
     * Nhận tham số đầu vào totalScore kiểu Double và gán cho thuộc tính totalScore.
     * Tác giả: baodang96
     */
    public void setTotalScore(Double totalScore) { this.totalScore = totalScore; }
}
