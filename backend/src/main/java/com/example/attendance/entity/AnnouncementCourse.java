package com.example.attendance.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

/**
 * Thực thể trung gian biểu diễn quan hệ nhiều-nhiều (Many-to-Many) giữa Announcement và Course.
 * Đảm bảo mỗi cặp thông báo và lớp học phần là duy nhất thông qua ràng buộc unique constraint.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "announcement_courses", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"announcement_id", "course_id"})
})
public class AnnouncementCourse {

    // Khóa chính định danh duy nhất cho bản ghi liên kết thông báo - học phần, tự động tăng
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Đối tượng thông báo gốc gắn với liên kết này (ẩn khi tuần tự hóa JSON để tránh vòng lặp vô hạn)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "announcement_id", nullable = false)
    @JsonIgnore
    private Announcement announcement;

    // Đối tượng lớp học phần nhận thông báo trong mối liên kết này
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho JPA/Hibernate khi tải dữ liệu từ DB.
     * Không nhận tham số đầu vào và tạo mới một đối tượng AnnouncementCourse rỗng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementCourse() {}

    /**
     * Hàm khởi tạo bản ghi liên kết giữa một thông báo cụ thể và một lớp học phần cụ thể.
     * Nhận vào đối tượng Announcement và đối tượng Course, sau đó gán vào các thuộc tính thành viên tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AnnouncementCourse(Announcement announcement, Course course) {
        this.announcement = announcement;
        this.course = course;
    }

    /**
     * Lấy mã định danh duy nhất (id) của bản ghi liên kết thông báo - học phần.
     * Không nhận tham số đầu vào, trả về giá trị khóa chính kiểu Long.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh (id) cho bản ghi liên kết thông báo - học phần.
     * Nhận vào tham số id kiểu Long và cập nhật thuộc tính id của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy đối tượng thông báo thuộc về bản ghi liên kết này.
     * Không nhận tham số đầu vào, trả về thực thể Announcement tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Announcement getAnnouncement() { return announcement; }

    /**
     * Thiết lập đối tượng thông báo cho bản ghi liên kết này.
     * Nhận vào thực thể Announcement và gán vào thuộc tính announcement của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setAnnouncement(Announcement announcement) { this.announcement = announcement; }

    /**
     * Lấy đối tượng lớp học phần nhận thông báo trong liên kết này.
     * Không nhận tham số đầu vào, trả về thực thể Course tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Course getCourse() { return course; }

    /**
     * Thiết lập đối tượng lớp học phần cho bản ghi liên kết này.
     * Nhận vào thực thể Course và cập nhật thuộc tính course của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourse(Course course) { this.course = course; }
}
