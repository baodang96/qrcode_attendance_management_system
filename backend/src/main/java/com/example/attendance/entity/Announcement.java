package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Thực thể đại diện cho thông báo do Giảng viên gửi tới một hoặc nhiều lớp học phần.
 * Lưu trữ tiêu đề, nội dung thông báo, người gửi, danh sách học phần nhận và thời điểm tạo.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "announcements")
public class Announcement {

    // Khóa chính định danh duy nhất cho mỗi bản ghi thông báo, tự động tăng trong cơ sở dữ liệu
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Đối tượng người dùng (thường là Giảng viên) đã tạo và gửi thông báo này
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "sender_id", nullable = false)
    private User sender;

    // Tiêu đề ngắn gọn của thông báo (tối đa 500 ký tự, không được để trống)
    @Column(nullable = false, length = 500)
    private String title;

    // Nội dung chi tiết của thông báo được lưu dưới dạng văn bản dài (TEXT)
    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    // Danh sách các bản ghi liên kết giữa thông báo này và các lớp học phần nhận thông báo
    @OneToMany(mappedBy = "announcement", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<AnnouncementCourse> courses = new ArrayList<>();

    // Thời điểm bản ghi thông báo được khởi tạo lần đầu (không cho phép cập nhật lại)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho cơ chế ánh xạ của JPA/Hibernate.
     * Không nhận tham số đầu vào và khởi tạo một đối tượng Announcement rỗng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Announcement() {}

    /**
     * Hàm khởi tạo thông báo mới với đầy đủ thông tin người gửi, tiêu đề và nội dung.
     * Nhận vào đối tượng người gửi (sender), chuỗi tiêu đề (title) và nội dung (content),
     * sau đó gán trực tiếp các giá trị này vào các thuộc tính tương ứng của thực thể.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Announcement(User sender, String title, String content) {
        this.sender = sender;
        this.title = title;
        this.content = content;
    }

    /**
     * Phương thức callback của JPA tự động chạy trước khi lưu mới (persist) bản ghi vào cơ sở dữ liệu.
     * Kiểm tra nếu thuộc tính createdAt chưa có giá trị thì tự động gán bằng thời điểm hệ thống hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    /**
     * Lấy mã định danh duy nhất (id) của thông báo.
     * Không nhận tham số đầu vào, trả về giá trị Long là khóa chính của bản ghi thông báo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập hoặc cập nhật mã định danh (id) cho thông báo.
     * Nhận vào tham số id kiểu Long và gán cho thuộc tính khóa chính của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy thông tin người dùng (Giảng viên) đã gửi thông báo.
     * Không nhận tham số đầu vào, trả về đối tượng User đại diện cho người gửi.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public User getSender() { return sender; }

    /**
     * Thiết lập người dùng gửi thông báo.
     * Nhận vào đối tượng User sender và cập nhật vào thuộc tính sender của thông báo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSender(User sender) { this.sender = sender; }

    /**
     * Lấy tiêu đề của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi String chứa tiêu đề thông báo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getTitle() { return title; }

    /**
     * Thiết lập tiêu đề cho thông báo.
     * Nhận vào chuỗi title và gán giá trị mới cho thuộc tính tiêu đề của thông báo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setTitle(String title) { this.title = title; }

    /**
     * Lấy nội dung chi tiết của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi String chứa toàn bộ nội dung thông báo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getContent() { return content; }

    /**
     * Thiết lập nội dung chi tiết cho thông báo.
     * Nhận vào chuỗi content và cập nhật vào thuộc tính nội dung của thông báo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setContent(String content) { this.content = content; }

    /**
     * Lấy danh sách các liên kết giữa thông báo và các lớp học phần nhận thông báo.
     * Không nhận tham số đầu vào, trả về danh sách các đối tượng AnnouncementCourse.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public List<AnnouncementCourse> getCourses() { return courses; }

    /**
     * Thiết lập danh sách các lớp học phần liên kết nhận thông báo này.
     * Nhận vào danh sách đối tượng AnnouncementCourse và gán cho thuộc tính courses.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourses(List<AnnouncementCourse> courses) { this.courses = courses; }

    /**
     * Lấy thời điểm thông báo được tạo.
     * Không nhận tham số đầu vào, trả về đối tượng Instant biểu thị mốc thời gian khởi tạo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm tạo thông báo.
     * Nhận vào mốc thời gian createdAt kiểu Instant và gán vào thuộc tính createdAt của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
