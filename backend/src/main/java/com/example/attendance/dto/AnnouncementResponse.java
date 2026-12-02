package com.example.attendance.dto;

import com.example.attendance.entity.Announcement;
import com.example.attendance.entity.AnnouncementCourse;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

/**
 * DTO chứa dữ liệu phản hồi thông tin chi tiết của một thông báo trả về cho phía client.
 * Tác giả: baodang96
 * @author baodang96
 */
public class AnnouncementResponse {
    // Biến lưu mã định danh duy nhất (ID) của thông báo
    private Long id;
    // Biến lưu tiêu đề của thông báo
    private String title;
    // Biến lưu nội dung chi tiết của thông báo
    private String content;
    // Biến lưu mã định danh (ID) của người gửi thông báo (giảng viên/quản trị viên)
    private Long senderId;
    // Biến lưu họ và tên hiển thị của người gửi thông báo
    private String senderName;
    // Biến lưu danh sách tên các lớp học phần được gắn với thông báo này
    private List<String> courseNames;
    // Biến lưu danh sách mã định danh (ID) của các lớp học phần được gắn với thông báo này
    private List<Long> courseIds;
    // Biến lưu mốc thời gian thông báo được tạo trong hệ thống
    private Instant createdAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế tạo đối tượng và tuần tự hóa JSON.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementResponse() {}

    /**
     * Hàm khởi tạo chuyển đổi dữ liệu từ thực thể Announcement sang đối tượng DTO AnnouncementResponse.
     * Hoạt động: Nhận đối tượng entity Announcement làm đầu vào; sao chép id, title, content, createdAt; kiểm tra nếu thông tin người gửi (sender) khác null thì trích xuất senderId và senderName; kiểm tra nếu danh sách liên kết lớp học phần (courses) khác null thì dùng Stream API duyệt qua từng phần tử để trích xuất danh sách tên lớp (courseNames) và mã lớp (courseIds).
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementResponse(Announcement announcement) {
        this.id = announcement.getId();
        this.title = announcement.getTitle();
        this.content = announcement.getContent();
        if (announcement.getSender() != null) {
            this.senderId = announcement.getSender().getId();
            this.senderName = announcement.getSender().getName();
        }
        if (announcement.getCourses() != null) {
            this.courseNames = announcement.getCourses().stream()
                    .map(ac -> ac.getCourse() != null ? ac.getCourse().getName() : "")
                    .collect(Collectors.toList());
            this.courseIds = announcement.getCourses().stream()
                    .map(ac -> ac.getCourse() != null ? ac.getCourse().getId() : null)
                    .collect(Collectors.toList());
        }
        this.createdAt = announcement.getCreatedAt();
    }

    /**
     * Phương thức lấy mã định danh của thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị thuộc tính id kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh cho thông báo.
     * Hoạt động: Nhận tham số id kiểu Long và gán vào thuộc tính id của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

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
     * Phương thức lấy mã định danh của người gửi thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị senderId kiểu Long.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getSenderId() { return senderId; }

    /**
     * Phương thức thiết lập mã định danh của người gửi thông báo.
     * Hoạt động: Nhận tham số senderId kiểu Long và gán vào thuộc tính senderId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSenderId(Long senderId) { this.senderId = senderId; }

    /**
     * Phương thức lấy họ và tên của người gửi thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi tên người gửi lưu trong thuộc tính senderName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSenderName() { return senderName; }

    /**
     * Phương thức thiết lập họ và tên của người gửi thông báo.
     * Hoạt động: Nhận tham số senderName kiểu String và gán vào thuộc tính senderName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSenderName(String senderName) { this.senderName = senderName; }

    /**
     * Phương thức lấy danh sách tên các lớp học phần nhận thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về danh sách chuỗi tên lớp học phần lưu trong thuộc tính courseNames.
     * Tác giả: baodang96
     * @author baodang96
     */
    public List<String> getCourseNames() { return courseNames; }

    /**
     * Phương thức thiết lập danh sách tên các lớp học phần nhận thông báo.
     * Hoạt động: Nhận danh sách courseNames kiểu List chứa các chuỗi String và gán vào thuộc tính courseNames của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourseNames(List<String> courseNames) { this.courseNames = courseNames; }

    /**
     * Phương thức lấy danh sách ID các lớp học phần nhận thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về danh sách ID lớp học phần lưu trong thuộc tính courseIds.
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

    /**
     * Phương thức lấy thời điểm tạo thông báo.
     * Hoạt động: Không nhận tham số đầu vào, trả về mốc thời gian Instant lưu trong thuộc tính createdAt.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Phương thức thiết lập thời điểm tạo thông báo.
     * Hoạt động: Nhận tham số createdAt kiểu Instant và gán vào thuộc tính createdAt của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
