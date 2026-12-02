package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Lịch sử các thông báo đã gửi cho người dùng (để xem trong màn hình Notification).
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "notification_logs")
public class NotificationLog {

    // Khóa chính định danh duy nhất của bản ghi lịch sử thông báo (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Người dùng nhận thông báo này (quan hệ nhiều-một, tải lười LAZY để tối ưu hiệu năng truy vấn)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // Phân loại thông báo để xử lý điều hướng trên giao diện (ví dụ: 'MESSAGE', 'ANNOUNCEMENT', 'SESSION_OPENED')
    @Column(nullable = false, length = 50)
    private String type; // 'MESSAGE', 'ANNOUNCEMENT', 'SESSION_OPENED'

    // Tiêu đề ngắn gọn của thông báo hiển thị cho người dùng (tối đa 500 ký tự)
    @Column(nullable = false, length = 500)
    private String title;

    // Nội dung chi tiết của thông báo (kiểu TEXT để lưu được nội dung dài)
    @Column(columnDefinition = "TEXT")
    private String body;

    // Chuỗi JSON chứa dữ liệu đính kèm bổ sung của thông báo (ví dụ: courseId, sessionId, conversationId để điều hướng khi bấm vào)
    @Column(name = "data_json", columnDefinition = "TEXT")
    private String dataJson;

    // Cờ đánh dấu người dùng đã xem/đọc thông báo này hay chưa (mặc định là false - chưa đọc)
    @Column(name = "is_read", nullable = false)
    private Boolean isRead = false;

    // Thời điểm thông báo được tạo và ghi nhận vào lịch sử (không cho phép sửa đổi)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    /**
     * Constructor mặc định không tham số phục vụ cho JPA/Hibernate khi ánh xạ thực thể từ CSDL.
     * Tác giả: baodang96
     * @author baodang96
     */
    public NotificationLog() {}

    /**
     * Constructor khởi tạo bản ghi lịch sử thông báo mới cho người dùng.
     * Nhận vào người nhận (user), loại thông báo (type), tiêu đề (title), nội dung (body) và dữ liệu bổ sung dạng JSON (dataJson);
     * gán vào các thuộc tính thành viên và thiết lập trạng thái mặc định chưa đọc (isRead = false).
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param user Người dùng nhận thông báo
     * @param type Loại thông báo ('MESSAGE', 'ANNOUNCEMENT', 'SESSION_OPENED',...)
     * @param title Tiêu đề thông báo
     * @param body Nội dung chi tiết thông báo
     * @param dataJson Dữ liệu metadata đính kèm dưới dạng chuỗi JSON
     */
    public NotificationLog(User user, String type, String title, String body, String dataJson) {
        this.user = user;
        this.type = type;
        this.title = title;
        this.body = body;
        this.dataJson = dataJson;
        this.isRead = false;
    }

    /**
     * Hàm callback JPA tự động chạy trước khi thêm mới bản ghi lịch sử thông báo vào CSDL.
     * Gán thời gian hệ thống hiện tại (Instant.now()) cho createdAt nếu đang null, và đặt mặc định isRead = false nếu chưa được gán.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.isRead == null) {
            this.isRead = false;
        }
    }

    /**
     * Lấy mã định danh duy nhất (ID) của bản ghi thông báo.
     * Không nhận tham số, trả về giá trị thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của bản ghi NotificationLog kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho bản ghi thông báo.
     * Nhận vào giá trị id kiểu Long và gán vào thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy thông tin người dùng nhận thông báo này.
     * Không nhận tham số, trả về đối tượng User lưu trong thuộc tính user.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng User nhận thông báo
     */
    public User getUser() { return user; }

    /**
     * Thiết lập người dùng nhận thông báo.
     * Nhận vào đối tượng User và gán cho thuộc tính user.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param user Đối tượng User nhận thông báo cần gán
     */
    public void setUser(User user) { this.user = user; }

    /**
     * Lấy chuỗi mã phân loại thông báo.
     * Không nhận tham số, trả về giá trị thuộc tính type.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi loại thông báo
     */
    public String getType() { return type; }

    /**
     * Thiết lập chuỗi mã phân loại cho thông báo.
     * Nhận vào chuỗi type và gán cho thuộc tính type.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param type Chuỗi loại thông báo cần thiết lập
     */
    public void setType(String type) { this.type = type; }

    /**
     * Lấy tiêu đề của thông báo.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính title.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tiêu đề thông báo
     */
    public String getTitle() { return title; }

    /**
     * Thiết lập tiêu đề cho thông báo.
     * Nhận vào chuỗi title và gán cho thuộc tính title.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param title Tiêu đề thông báo cần thiết lập
     */
    public void setTitle(String title) { this.title = title; }

    /**
     * Lấy nội dung chi tiết của thông báo.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính body.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Nội dung chi tiết thông báo
     */
    public String getBody() { return body; }

    /**
     * Thiết lập nội dung chi tiết cho thông báo.
     * Nhận vào chuỗi body và gán cho thuộc tính body.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param body Nội dung chi tiết thông báo cần thiết lập
     */
    public void setBody(String body) { this.body = body; }

    /**
     * Lấy chuỗi dữ liệu JSON đính kèm của thông báo.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính dataJson.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi JSON dữ liệu đính kèm
     */
    public String getDataJson() { return dataJson; }

    /**
     * Thiết lập chuỗi dữ liệu JSON đính kèm cho thông báo.
     * Nhận vào chuỗi dataJson và gán cho thuộc tính dataJson.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param dataJson Chuỗi JSON dữ liệu đính kèm cần thiết lập
     */
    public void setDataJson(String dataJson) { this.dataJson = dataJson; }

    /**
     * Kiểm tra xem thông báo đã được người dùng đọc hay chưa.
     * Trả về true nếu thuộc tính isRead khác null và có giá trị true, ngược lại trả về false.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Boolean cho biết thông báo đã được đọc hay chưa
     */
    public Boolean getIsRead() { return isRead != null && isRead; }

    /**
     * Thiết lập trạng thái đã đọc (isRead) cho thông báo.
     * Nhận vào giá trị Boolean và gán cho thuộc tính isRead.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param isRead Trạng thái đã đọc cần thiết lập
     */
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    /**
     * Lấy thời điểm tạo bản ghi thông báo.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm tạo thông báo kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm tạo cho bản ghi thông báo.
     * Nhận vào đối tượng Instant và gán vào thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm tạo cần thiết lập
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
