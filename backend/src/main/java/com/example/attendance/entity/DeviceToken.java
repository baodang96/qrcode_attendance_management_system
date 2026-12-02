package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Lưu FCM Device Token cho từng thiết bị của User để gửi Push Notification.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "device_tokens")
public class DeviceToken {

    // Khóa chính định danh duy nhất của bản ghi token thiết bị (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Tài khoản người dùng sở hữu thiết bị đăng ký nhận thông báo đẩy (quan hệ nhiều-một, tải lười LAZY)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    // Chuỗi mã token của Firebase Cloud Messaging cấp cho trình duyệt/thiết bị (duy nhất, tối đa 500 ký tự)
    @Column(name = "fcm_token", nullable = false, unique = true, length = 500)
    private String fcmToken;

    // Thông tin mô tả thiết bị hoặc trình duyệt của người dùng (ví dụ: User-Agent, tên hệ điều hành)
    @Column(name = "device_info")
    private String deviceInfo;

    // Cờ đánh dấu token thiết bị còn hiệu lực nhận thông báo đẩy hay không (mặc định true)
    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    // Thời điểm token thiết bị được đăng ký lần đầu (không cho phép sửa đổi)
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm bản ghi token thiết bị được làm mới hoặc cập nhật trạng thái gần nhất
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    /**
     * Constructor mặc định không tham số phục vụ cho JPA/Hibernate khi ánh xạ thực thể.
     * Tác giả: baodang96
     * @author baodang96
     */
    public DeviceToken() {}

    /**
     * Constructor khởi tạo bản ghi FCM Device Token mới cho người dùng.
     * Nhận vào đối tượng User, chuỗi fcmToken và chuỗi mô tả deviceInfo; gán vào các thuộc tính tương ứng
     * và đặt trạng thái hoạt động mặc định isActive = true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param user Người dùng sở hữu thiết bị
     * @param fcmToken Chuỗi FCM token định danh thiết bị nhận thông báo
     * @param deviceInfo Thông tin mô tả thiết bị/trình duyệt
     */
    public DeviceToken(User user, String fcmToken, String deviceInfo) {
        this.user = user;
        this.fcmToken = fcmToken;
        this.deviceInfo = deviceInfo;
        this.isActive = true;
    }

    /**
     * Hàm callback JPA tự động chạy trước khi thêm mới bản ghi token thiết bị vào CSDL.
     * Khởi tạo giá trị mặc định thời gian hiện tại (Instant.now()) cho createdAt, updatedAt nếu đang null,
     * và đặt mặc định isActive = true nếu chưa được chỉ định.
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
        if (this.isActive == null) {
            this.isActive = true;
        }
    }

    /**
     * Hàm callback JPA tự động chạy trước khi cập nhật bản ghi token thiết bị trong CSDL.
     * Cập nhật thuộc tính updatedAt thành thời điểm hiện tại (Instant.now()).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Lấy mã định danh duy nhất (ID) của bản ghi token thiết bị.
     * Không nhận tham số, trả về giá trị thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của bản ghi DeviceToken kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho bản ghi token thiết bị.
     * Nhận vào giá trị id kiểu Long và gán vào thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy thông tin người dùng sở hữu token thiết bị này.
     * Không nhận tham số, trả về đối tượng User trong thuộc tính user.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng User sở hữu thiết bị
     */
    public User getUser() { return user; }

    /**
     * Thiết lập người dùng sở hữu cho bản ghi token thiết bị.
     * Nhận vào đối tượng User và gán cho thuộc tính user.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param user Đối tượng User cần gán
     */
    public void setUser(User user) { this.user = user; }

    /**
     * Lấy chuỗi FCM token của thiết bị để gửi thông báo đẩy qua Firebase.
     * Không nhận tham số, trả về chuỗi fcmToken.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi FCM token
     */
    public String getFcmToken() { return fcmToken; }

    /**
     * Thiết lập chuỗi FCM token cho bản ghi thiết bị.
     * Nhận vào chuỗi fcmToken và gán cho thuộc tính fcmToken.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param fcmToken Chuỗi FCM token cần gán
     */
    public void setFcmToken(String fcmToken) { this.fcmToken = fcmToken; }

    /**
     * Lấy thông tin mô tả thiết bị hoặc trình duyệt đã đăng ký token.
     * Không nhận tham số, trả về chuỗi deviceInfo.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi thông tin thiết bị
     */
    public String getDeviceInfo() { return deviceInfo; }

    /**
     * Thiết lập thông tin mô tả thiết bị hoặc trình duyệt cho bản ghi token.
     * Nhận vào chuỗi deviceInfo và gán cho thuộc tính deviceInfo.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param deviceInfo Chuỗi mô tả thiết bị cần gán
     */
    public void setDeviceInfo(String deviceInfo) { this.deviceInfo = deviceInfo; }

    /**
     * Kiểm tra xem token thiết bị có đang ở trạng thái hoạt động hợp lệ hay không.
     * Trả về true nếu thuộc tính isActive khác null và mang giá trị true, ngược lại trả về false.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Boolean cho biết token có đang hoạt động hay không
     */
    public Boolean getIsActive() { return isActive != null && isActive; }

    /**
     * Thiết lập cờ trạng thái hoạt động (isActive) cho token thiết bị (ví dụ vô hiệu hóa khi đăng xuất hoặc token hết hạn).
     * Nhận vào giá trị Boolean và gán cho thuộc tính isActive.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param isActive Trạng thái hoạt động cần thiết lập
     */
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    /**
     * Lấy thời điểm đăng ký lần đầu của bản ghi token thiết bị.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm tạo kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm đăng ký lần đầu cho bản ghi token thiết bị.
     * Nhận vào đối tượng Instant và gán cho thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm tạo cần gán
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của bản ghi token thiết bị.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm cập nhật gần nhất kiểu Instant
     */
    public Instant getUpdatedAt() { return updatedAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho bản ghi token thiết bị.
     * Nhận vào đối tượng Instant và gán cho thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param updatedAt Thời điểm cập nhật cần gán
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
