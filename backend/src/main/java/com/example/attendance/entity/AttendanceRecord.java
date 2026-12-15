package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể lưu trữ bản ghi điểm danh của từng sinh viên trong một phiên điểm danh (ClassSession).
 * Mỗi sinh viên chỉ có tối đa một bản ghi điểm danh trên mỗi phiên học, kèm theo thông tin thời gian quét,
 * trạng thái xác thực, tọa độ GPS, khoảng cách tới giảng viên và mã thiết bị.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "attendance_records",
       uniqueConstraints = @UniqueConstraint(columnNames = {"session_id", "student_id"}))
public class AttendanceRecord {

    // Khóa chính định danh duy nhất cho mỗi bản ghi điểm danh, tự động tăng trong cơ sở dữ liệu
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Phiên điểm danh (buổi học) mà bản ghi điểm danh này trực thuộc
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private ClassSession session;

    // Sinh viên thực hiện quét mã QR hoặc được ghi nhận điểm danh trong phiên học
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    // Mốc thời gian sinh viên thực hiện quét mã QR hoặc được tạo bản ghi điểm danh
    @Column(nullable = false)
    private Instant scannedAt;

    // Trạng thái xác thực điểm danh của sinh viên (ví dụ: hợp lệ, đi trễ, vắng mặt, nghi ngờ...)
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private VerificationStatus verificationStatus;

    // Ghi chú bổ sung cho bản ghi điểm danh (ví dụ: lý do chỉnh sửa thủ công, cảnh báo thiết bị/vị trí)
    @Column
    private String note;

    // Vĩ độ GPS của sinh viên tại thời điểm thực hiện quét mã điểm danh
    @Column(name = "latitude")
    private Double latitude;

    // Kinh độ GPS của sinh viên tại thời điểm thực hiện quét mã điểm danh
    @Column(name = "longitude")
    private Double longitude;

    // Khoảng cách tính bằng mét từ vị trí GPS của sinh viên tới vị trí chuẩn của phiên điểm danh
    @Column(name = "distance_meters")
    private Double distanceMeters;

    // Mã định danh thiết bị của sinh viên dùng để quét QR nhằm phát hiện gian lận điểm danh hộ
    @Column(name = "device_id")
    private String deviceId;

    // Điểm nghi vấn gian lận do mô hình AI tự huấn luyện tính toán (0.0 -> 1.0)
    @Column(name = "fraud_score")
    private Double fraudScore;

    // Mức độ nghi vấn gian lận (NORMAL, SUSPICIOUS, HIGH_RISK)
    @Column(name = "fraud_level", length = 32)
    private String fraudLevel;

    // Các lý do cảnh báo gian lận bằng tiếng Việt (ngăn cách bởi dấu "; ")
    @Column(name = "fraud_reasons", length = 1000)
    private String fraudReasons;

    // Thời điểm bản ghi điểm danh được cập nhật lần gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho JPA/Hibernate.
     * Không nhận tham số đầu vào và tạo một đối tượng AttendanceRecord rỗng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRecord() {}

    /**
     * Hàm khởi tạo đầy đủ bản ghi điểm danh bao gồm cả id, phiên học, sinh viên và trạng thái xác thực.
     * Nhận vào id, session, student và verificationStatus; tự động gán scannedAt bằng thời điểm hiện tại
     * và lưu toàn bộ thông tin vào các thuộc tính tương ứng của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRecord(Long id, ClassSession session, User student, VerificationStatus verificationStatus) {
        this.id = id;
        this.session = session;
        this.student = student;
        this.scannedAt = Instant.now();
        this.verificationStatus = verificationStatus;
    }

    /**
     * Hàm khởi tạo bản ghi điểm danh mới (chưa có id) với phiên học, sinh viên và trạng thái xác thực.
     * Nhận vào session, student và verificationStatus; tự động gán thời gian quét scannedAt là thời điểm hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceRecord(ClassSession session, User student, VerificationStatus verificationStatus) {
        this.session = session;
        this.student = student;
        this.scannedAt = Instant.now();
        this.verificationStatus = verificationStatus;
    }

    /**
     * Phương thức callback của JPA tự động thực thi ngay trước khi lưu mới (persist) bản ghi vào DB.
     * Kiểm tra nếu scannedAt hoặc updatedAt chưa được thiết lập thì gán mặc định bằng thời điểm hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.scannedAt == null) {
            this.scannedAt = Instant.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
        }
    }

    /**
     * Phương thức callback của JPA tự động thực thi ngay trước khi cập nhật (update) bản ghi trong DB.
     * Tự động làm mới thuộc tính updatedAt thành thời điểm hệ thống hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Lấy mã định danh khóa chính (id) của bản ghi điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Long là id của bản ghi.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh khóa chính (id) cho bản ghi điểm danh.
     * Nhận vào tham số id kiểu Long và cập nhật vào thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy thông tin phiên điểm danh mà bản ghi này thuộc về.
     * Không nhận tham số đầu vào, trả về đối tượng ClassSession tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassSession getSession() { return session; }

    /**
     * Thiết lập phiên điểm danh cho bản ghi điểm danh này.
     * Nhận vào đối tượng ClassSession và gán vào thuộc tính session.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSession(ClassSession session) { this.session = session; }

    /**
     * Lấy thông tin sinh viên gắn với bản ghi điểm danh này.
     * Không nhận tham số đầu vào, trả về đối tượng User đại diện cho sinh viên.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public User getStudent() { return student; }

    /**
     * Thiết lập sinh viên cho bản ghi điểm danh này.
     * Nhận vào đối tượng User student và cập nhật thuộc tính student.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudent(User student) { this.student = student; }

    /**
     * Lấy mốc thời gian sinh viên quét mã điểm danh.
     * Không nhận tham số đầu vào, trả về đối tượng Instant biểu thị thời điểm quét.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getScannedAt() { return scannedAt; }

    /**
     * Thiết lập mốc thời gian quét mã điểm danh của sinh viên.
     * Nhận vào đối tượng Instant scannedAt và gán vào thuộc tính scannedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setScannedAt(Instant scannedAt) { this.scannedAt = scannedAt; }

    /**
     * Lấy trạng thái xác thực điểm danh hiện tại của bản ghi.
     * Không nhận tham số đầu vào, trả về giá trị enum VerificationStatus.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public VerificationStatus getVerificationStatus() { return verificationStatus; }

    /**
     * Thiết lập hoặc cập nhật trạng thái xác thực cho bản ghi điểm danh.
     * Nhận vào giá trị enum VerificationStatus và gán cho thuộc tính verificationStatus.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setVerificationStatus(VerificationStatus verificationStatus) { this.verificationStatus = verificationStatus; }

    /**
     * Lấy nội dung ghi chú đi kèm bản ghi điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi String ghi chú (hoặc null nếu không có).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getNote() { return note; }

    /**
     * Thiết lập nội dung ghi chú cho bản ghi điểm danh.
     * Nhận vào chuỗi note và lưu vào thuộc tính note của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setNote(String note) { this.note = note; }

    /**
     * Lấy vĩ độ GPS nơi sinh viên thực hiện điểm danh.
     * Không nhận tham số đầu vào, trả về số thực Double biểu thị vĩ độ (hoặc null nếu không thu thập).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Thiết lập vĩ độ GPS cho bản ghi điểm danh.
     * Nhận vào giá trị Double latitude và cập nhật thuộc tính latitude.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Lấy kinh độ GPS nơi sinh viên thực hiện điểm danh.
     * Không nhận tham số đầu vào, trả về số thực Double biểu thị kinh độ (hoặc null nếu không thu thập).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Thiết lập kinh độ GPS cho bản ghi điểm danh.
     * Nhận vào giá trị Double longitude và cập nhật thuộc tính longitude.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Lấy khoảng cách (mét) từ vị trí sinh viên tới tâm vùng địa lý của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Double biểu thị khoảng cách tính bằng mét.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getDistanceMeters() { return distanceMeters; }

    /**
     * Thiết lập khoảng cách (mét) từ vị trí sinh viên tới vị trí phiên điểm danh.
     * Nhận vào giá trị Double distanceMeters và gán cho thuộc tính distanceMeters.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDistanceMeters(Double distanceMeters) { this.distanceMeters = distanceMeters; }

    /**
     * Lấy mã định danh thiết bị đã dùng để quét mã điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi String chứa mã thiết bị.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getDeviceId() { return deviceId; }

    /**
     * Thiết lập mã định danh thiết bị thực hiện điểm danh.
     * Nhận vào chuỗi deviceId và cập nhật thuộc tính deviceId của bản ghi.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDeviceId(String deviceId) { this.deviceId = deviceId; }

    public Double getFraudScore() { return fraudScore; }
    public void setFraudScore(Double fraudScore) { this.fraudScore = fraudScore; }

    public String getFraudLevel() { return fraudLevel; }
    public void setFraudLevel(String fraudLevel) { this.fraudLevel = fraudLevel; }

    public String getFraudReasons() { return fraudReasons; }
    public void setFraudReasons(String fraudReasons) { this.fraudReasons = fraudReasons; }

    /**
     * Lấy thời điểm cập nhật gần nhất của bản ghi điểm danh.
     * Không nhận tham số đầu vào; kiểm tra nếu updatedAt khác null thì trả về updatedAt,
     * ngược lại trả về thời điểm quét ban đầu (scannedAt) làm giá trị dự phòng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : scannedAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho bản ghi điểm danh.
     * Nhận vào mốc thời gian updatedAt kiểu Instant và gán vào thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
