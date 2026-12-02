package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể biểu diễn cuộc hội thoại nhắn tin 1-1 giữa Sinh viên và Giảng viên
 * trong khuôn khổ một Lớp học phần cụ thể.
 * Đảm bảo mỗi cặp (course_id, student_id) chỉ tồn tại duy nhất một cuộc hội thoại.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "conversations", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"course_id", "student_id"})
})
public class Conversation {

    // Khóa chính định danh duy nhất của cuộc hội thoại (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Lớp học phần mà cuộc hội thoại này trực thuộc (quan hệ nhiều-một, tải tức thời)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    // Tài khoản sinh viên tham gia cuộc hội thoại (quan hệ nhiều-một, tải tức thời)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    // Tài khoản giảng viên phụ trách lớp học phần tham gia cuộc hội thoại (quan hệ nhiều-một, tải tức thời)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "lecturer_id", nullable = false)
    private User lecturer;

    // Thời điểm cuộc hội thoại được khởi tạo lần đầu (không cho phép cập nhật lại)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm cập nhật gần nhất của cuộc hội thoại (dùng để sắp xếp hội thoại mới nhất lên đầu)
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /**
     * Constructor mặc định không tham số phục vụ cho cơ chế khởi tạo thực thể của JPA/Hibernate.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Conversation() {}

    /**
     * Constructor khởi tạo cuộc hội thoại mới với thông tin lớp học phần, sinh viên và giảng viên.
     * Nhận vào đối tượng Course, User (sinh viên) và User (giảng viên) rồi gán trực tiếp cho các thuộc tính tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param course Lớp học phần gắn với cuộc hội thoại
     * @param student Sinh viên tham gia cuộc hội thoại
     * @param lecturer Giảng viên tham gia cuộc hội thoại
     */
    public Conversation(Course course, User student, User lecturer) {
        this.course = course;
        this.student = student;
        this.lecturer = lecturer;
    }

    /**
     * Hàm callback JPA tự động chạy trước khi lưu bản ghi mới vào cơ sở dữ liệu.
     * Kiểm tra nếu createdAt hoặc updatedAt đang là null thì gán thời gian hệ thống hiện tại (Instant.now()).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
        }
    }

    /**
     * Hàm callback JPA tự động chạy trước khi cập nhật bản ghi trong cơ sở dữ liệu.
     * Cập nhật lại thuộc tính updatedAt thành thời điểm hiện tại (Instant.now()).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Lấy mã định danh duy nhất (ID) của cuộc hội thoại.
     * Không nhận tham số, trả về giá trị thuộc tính id hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của cuộc hội thoại kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho cuộc hội thoại.
     * Nhận vào giá trị id kiểu Long và gán vào thuộc tính id của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy thông tin lớp học phần gắn với cuộc hội thoại này.
     * Không nhận tham số, trả về đối tượng Course hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng Course của cuộc hội thoại
     */
    public Course getCourse() { return course; }

    /**
     * Thiết lập lớp học phần gắn với cuộc hội thoại này.
     * Nhận vào đối tượng Course và gán cho thuộc tính course của thực thể.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param course Đối tượng Course cần gán
     */
    public void setCourse(Course course) { this.course = course; }

    /**
     * Lấy thông tin tài khoản sinh viên tham gia cuộc hội thoại.
     * Không nhận tham số, trả về đối tượng User đóng vai trò sinh viên.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng User của sinh viên
     */
    public User getStudent() { return student; }

    /**
     * Thiết lập tài khoản sinh viên tham gia cuộc hội thoại.
     * Nhận vào đối tượng User của sinh viên và gán cho thuộc tính student.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param student Đối tượng User của sinh viên cần gán
     */
    public void setStudent(User student) { this.student = student; }

    /**
     * Lấy thông tin tài khoản giảng viên tham gia cuộc hội thoại.
     * Không nhận tham số, trả về đối tượng User đóng vai trò giảng viên.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng User của giảng viên
     */
    public User getLecturer() { return lecturer; }

    /**
     * Thiết lập tài khoản giảng viên tham gia cuộc hội thoại.
     * Nhận vào đối tượng User của giảng viên và gán cho thuộc tính lecturer.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param lecturer Đối tượng User của giảng viên cần gán
     */
    public void setLecturer(User lecturer) { this.lecturer = lecturer; }

    /**
     * Lấy thời điểm cuộc hội thoại được khởi tạo.
     * Không nhận tham số, trả về giá trị Instant lưu trong thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm tạo cuộc hội thoại kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm khởi tạo cho cuộc hội thoại.
     * Nhận vào đối tượng Instant và gán vào thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm khởi tạo cần gán
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của cuộc hội thoại.
     * Không nhận tham số, trả về giá trị Instant lưu trong thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm cập nhật gần nhất kiểu Instant
     */
    public Instant getUpdatedAt() { return updatedAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho cuộc hội thoại.
     * Nhận vào đối tượng Instant và gán vào thuộc tính updatedAt (ví dụ khi có tin nhắn mới).
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param updatedAt Thời điểm cập nhật cần gán
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
