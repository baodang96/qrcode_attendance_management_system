package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

/**
 * DTO nhận dữ liệu yêu cầu tạo và gửi thông báo mới từ giảng viên hoặc quản trị viên đến các lớp học phần.
 * Tác giả: baodang96
 * @author baodang96
 */
public class AnnouncementRequest {

    // Biến lưu tiêu đề của thông báo cần gửi (bắt buộc không được để trống)
    @NotBlank(message = "Tiêu đề thông báo không được để trống")
    private String title;

    // Biến lưu nội dung chi tiết của thông báo (bắt buộc không được để trống)
    @NotBlank(message = "Nội dung thông báo không được để trống")
    private String content;

    // Biến lưu danh sách ID của các lớp học phần nhận thông báo (bắt buộc phải có ít nhất một lớp học phần)
    @NotEmpty(message = "Cần chọn ít nhất một lớp học phần để gửi thông báo")
    private List<Long> courseIds;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế ánh xạ dữ liệu JSON của Spring/Jackson.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementRequest() {}

    /**
     * Hàm khởi tạo đầy đủ tham số để tạo đối tượng yêu cầu gửi thông báo.
     * Hoạt động: Nhận vào tiêu đề (title), nội dung (content) và danh sách mã lớp học phần (courseIds), sau đó gán lần lượt vào các thuộc tính tương ứng của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementRequest(String title, String content, List<Long> courseIds) {
        this.title = title;
        this.content = content;
        this.courseIds = courseIds;
    }

    /**
     * Phương thức lấy tiêu đề của thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tiêu đề lưu trong thuộc tính title.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getTitle() { return title; }

    /**
     * Phương thức thiết lập tiêu đề cho thông báo.
     * Hoạt động: Nhận tham số title kiểu String và gán vào thuộc tính title của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setTitle(String title) { this.title = title; }

    /**
     * Phương thức lấy nội dung chi tiết của thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi nội dung lưu trong thuộc tính content.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getContent() { return content; }

    /**
     * Phương thức thiết lập nội dung chi tiết cho thông báo.
     * Hoạt động: Nhận tham số content kiểu String và gán vào thuộc tính content của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setContent(String content) { this.content = content; }

    /**
     * Phương thức lấy danh sách ID các lớp học phần nhận thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về danh sách các mã lớp học phần lưu trong thuộc tính courseIds.
     * Tác giả: baodang96
     * @author baodang96
     */
    public List<Long> getCourseIds() { return courseIds; }

    /**
     * Phương thức thiết lập danh sách ID các lớp học phần nhận thông báo.
     * Hoạt động: Nhận danh sách courseIds kiểu List chứa các giá trị Long và gán vào thuộc tính courseIds của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseIds(List<Long> courseIds) { this.courseIds = courseIds; }
}
