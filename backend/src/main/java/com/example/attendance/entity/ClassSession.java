package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

/**
 * Thực thể đại diện cho một phiên điểm danh bằng mã QR của một lớp học phần (Course).
 * Lưu trữ thông tin buổi học, giảng viên mở phiên, mã token QR, thời hạn hiệu lực, trạng thái phiên,
 * thông tin gia hạn mở lại (đi trễ) cũng như cấu hình tọa độ giới hạn khoảng cách địa lý (Geofencing).
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "class_sessions")
public class ClassSession {

    // Khóa chính định danh duy nhất của phiên điểm danh, tự động tăng trong cơ sở dữ liệu
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Số phiên bản phục vụ cơ chế khóa lạc quan (Optimistic Locking) tránh xung đột cập nhật đồng thời
    @Version
    private Long version;

    // Lớp học phần mà phiên điểm danh này trực thuộc
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course; // Lớp học phần của phiên điểm danh

    // Buổi học theo lịch cụ thể được liên kết 1-1 với phiên điểm danh này
    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "lesson_id", unique = true)
    private CourseLesson lesson; // Buổi học gắn với phiên điểm danh (1-1)

    // Giảng viên phát tạo và quản lý phiên điểm danh
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lecturer_id", nullable = false)
    private User lecturer;

    // Thời điểm bắt đầu mở phiên điểm danh
    @Column(nullable = false)
    private Instant startedAt;

    // Thời điểm phiên điểm danh kết thúc hoặc bị đóng hoàn toàn
    private Instant endedAt;

    // Chuỗi mã token duy nhất dùng để sinh mã QR cho sinh viên quét điểm danh
    @Column(nullable = false, unique = true)
    private String qrToken;

    // Thời điểm mã QR hiện tại của phiên điểm danh hết hạn hiệu lực
    @Column(nullable = false)
    private Instant qrExpiresAt;

    // Trạng thái vòng đời hiện tại của phiên điểm danh (ACTIVE, EXPIRED, REOPENED, CLOSED...)
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SessionStatus status;

    // Thời điểm giảng viên thực hiện mở lại (gia hạn cho sinh viên đi trễ) phiên điểm danh
    @Column(name = "reopened_at")
    private Instant reopenedAt;

    // Thời điểm hết hạn ban đầu của mã QR trước khi phiên được mở lại để đối chiếu lịch sử
    @Column(name = "original_expired_at")
    private Instant originalExpiredAt;

    // Vĩ độ GPS tâm điểm của lớp học dùng để kiểm tra khoảng cách điểm danh (Geofencing)
    @Column(name = "latitude")
    private Double latitude;

    // Kinh độ GPS tâm điểm của lớp học dùng để kiểm tra khoảng cách điểm danh (Geofencing)
    @Column(name = "longitude")
    private Double longitude;

    // Bán kính tối đa tính bằng mét cho phép sinh viên đứng cách vị trí giảng viên khi quét mã
    @Column(name = "max_radius_meters")
    private Double maxRadiusMeters;

    // Thời điểm thông tin phiên điểm danh được cập nhật lần gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho JPA/Hibernate.
     * Không nhận tham số đầu vào và tạo một thực thể ClassSession rỗng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassSession() {}

    /**
     * Hàm khởi tạo đầy đủ phiên điểm danh kèm theo mã định danh id.
     * Nhận vào id, lớp học phần course, giảng viên lecturer, thời điểm bắt đầu startedAt,
     * chuỗi qrToken và thời điểm hết hạn qrExpiresAt; gán các thuộc tính và đặt trạng thái là ACTIVE.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassSession(Long id, Course course, User lecturer, Instant startedAt,
                        String qrToken, Instant qrExpiresAt) {
        this.id = id;
        this.course = course;
        this.lecturer = lecturer;
        this.startedAt = startedAt;
        this.qrToken = qrToken;
        this.qrExpiresAt = qrExpiresAt;
        this.status = SessionStatus.ACTIVE;
    }

    /**
     * Hàm khởi tạo phiên điểm danh mới (chưa có id) khi giảng viên bắt đầu mở điểm danh.
     * Nhận vào lớp học phần course, giảng viên lecturer, thời điểm mở startedAt, chuỗi qrToken
     * và thời hạn qrExpiresAt; khởi tạo đối tượng ở trạng thái đang hoạt động (SessionStatus.ACTIVE).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassSession(Course course, User lecturer, Instant startedAt,
                        String qrToken, Instant qrExpiresAt) {
        this.course = course;
        this.lecturer = lecturer;
        this.startedAt = startedAt;
        this.qrToken = qrToken;
        this.qrExpiresAt = qrExpiresAt;
        this.status = SessionStatus.ACTIVE;
    }

    /**
     * Phương thức callback của JPA tự động chạy ngay trước khi lưu mới (persist) phiên vào DB.
     * Kiểm tra nếu updatedAt đang null thì khởi tạo bằng thời điểm hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
        }
    }

    /**
     * Phương thức callback của JPA tự động chạy ngay trước khi cập nhật (update) phiên trong DB.
     * Ghi nhận thời điểm cập nhật mới nhất vào thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Lấy mã định danh khóa chính (id) của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Long là id của phiên.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh khóa chính (id) cho phiên điểm danh.
     * Nhận vào tham số id kiểu Long và cập nhật thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy đối tượng lớp học phần của phiên điểm danh này.
     * Không nhận tham số đầu vào, trả về thực thể Course tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Course getCourse() { return course; }

    /**
     * Thiết lập lớp học phần cho phiên điểm danh.
     * Nhận vào đối tượng Course và gán cho thuộc tính course.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourse(Course course) { this.course = course; }

    /**
     * Lấy buổi học theo lịch được gắn kết với phiên điểm danh này.
     * Không nhận tham số đầu vào, trả về đối tượng CourseLesson (hoặc null nếu chưa liên kết buổi học).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public CourseLesson getLesson() { return lesson; }

    /**
     * Thiết lập buổi học theo lịch gắn với phiên điểm danh này.
     * Nhận vào đối tượng CourseLesson và cập nhật thuộc tính lesson.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLesson(CourseLesson lesson) { this.lesson = lesson; }

    // Compatibility aliases
    /**
     * Phương thức bí danh tương thích ngược dùng để lấy lớp học phần của phiên (trả về thuộc tính course).
     * Không nhận tham số đầu vào, trả về thực thể Course hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Course getClassGroup() { return course; }

    /**
     * Phương thức bí danh tương thích ngược dùng để gán lớp học phần cho phiên (lưu vào thuộc tính course).
     * Nhận vào thực thể Course và cập nhật thuộc tính course.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setClassGroup(Course course) { this.course = course; }

    /**
     * Lấy thông tin giảng viên đã mở phiên điểm danh.
     * Không nhận tham số đầu vào, trả về đối tượng User đại diện cho giảng viên.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public User getLecturer() { return lecturer; }

    /**
     * Thiết lập giảng viên phụ trách phiên điểm danh.
     * Nhận vào đối tượng User lecturer và gán vào thuộc tính lecturer.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLecturer(User lecturer) { this.lecturer = lecturer; }

    /**
     * Lấy thời điểm bắt đầu mở phiên điểm danh.
     * Không nhận tham số đầu vào, trả về đối tượng Instant lưu thời gian bắt đầu.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getStartedAt() { return startedAt; }

    /**
     * Thiết lập thời điểm bắt đầu mở phiên điểm danh.
     * Nhận vào mốc thời gian startedAt kiểu Instant và cập nhật thuộc tính startedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }

    /**
     * Lấy thời điểm phiên điểm danh kết thúc.
     * Không nhận tham số đầu vào, trả về đối tượng Instant lưu thời gian kết thúc (hoặc null nếu chưa đóng).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getEndedAt() { return endedAt; }

    /**
     * Thiết lập thời điểm kết thúc cho phiên điểm danh.
     * Nhận vào mốc thời gian endedAt kiểu Instant và gán vào thuộc tính endedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }

    /**
     * Lấy chuỗi token định danh của mã QR hiện hành trong phiên điểm danh.
     * Không nhận tham số đầu vào, trả về chuỗi String qrToken.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getQrToken() { return qrToken; }

    /**
     * Thiết lập hoặc làm mới chuỗi token mã QR cho phiên điểm danh.
     * Nhận vào chuỗi qrToken và cập nhật thuộc tính qrToken.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }

    /**
     * Lấy thời điểm hết hạn hiệu lực của mã QR.
     * Không nhận tham số đầu vào, trả về đối tượng Instant biểu thị mốc hết hạn.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getQrExpiresAt() { return qrExpiresAt; }

    /**
     * Thiết lập thời điểm hết hạn hiệu lực mới cho mã QR.
     * Nhận vào mốc thời gian qrExpiresAt kiểu Instant và gán cho thuộc tính qrExpiresAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setQrExpiresAt(Instant qrExpiresAt) { this.qrExpiresAt = qrExpiresAt; }

    /**
     * Lấy trạng thái hiện tại của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị enum SessionStatus.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public SessionStatus getStatus() { return status; }

    /**
     * Thiết lập hoặc chuyển đổi trạng thái của phiên điểm danh.
     * Nhận vào giá trị enum SessionStatus và cập nhật thuộc tính status.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStatus(SessionStatus status) { this.status = status; }

    /**
     * Lấy thời điểm phiên điểm danh được mở lại (gia hạn đi trễ).
     * Không nhận tham số đầu vào, trả về đối tượng Instant (hoặc null nếu phiên chưa từng mở lại).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getReopenedAt() { return reopenedAt; }

    /**
     * Thiết lập thời điểm mở lại phiên điểm danh.
     * Nhận vào mốc thời gian reopenedAt kiểu Instant và lưu vào thuộc tính reopenedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setReopenedAt(Instant reopenedAt) { this.reopenedAt = reopenedAt; }

    /**
     * Lấy thời điểm hết hạn gốc ban đầu của phiên trước khi gia hạn mở lại.
     * Không nhận tham số đầu vào, trả về đối tượng Instant lưu mốc hết hạn đầu tiên.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getOriginalExpiredAt() { return originalExpiredAt; }

    /**
     * Thiết lập thời điểm hết hạn gốc ban đầu của phiên điểm danh.
     * Nhận vào mốc thời gian originalExpiredAt kiểu Instant và gán cho thuộc tính originalExpiredAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setOriginalExpiredAt(Instant originalExpiredAt) { this.originalExpiredAt = originalExpiredAt; }

    /**
     * Lấy vĩ độ GPS tâm vùng kiểm tra vị trí của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Double biểu thị vĩ độ (hoặc null nếu tắt định vị).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Thiết lập vĩ độ GPS tâm vùng kiểm tra vị trí cho phiên điểm danh.
     * Nhận vào giá trị Double latitude và cập nhật thuộc tính latitude.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Lấy kinh độ GPS tâm vùng kiểm tra vị trí của phiên điểm danh.
     * Không nhận tham số đầu vào, trả về giá trị Double biểu thị kinh độ (hoặc null nếu tắt định vị).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Thiết lập kinh độ GPS tâm vùng kiểm tra vị trí cho phiên điểm danh.
     * Nhận vào giá trị Double longitude và cập nhật thuộc tính longitude.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Lấy bán kính giới hạn tối đa (tính bằng mét) cho phép quét mã hợp lệ quanh vị trí lớp học.
     * Không nhận tham số đầu vào, trả về giá trị Double của thuộc tính maxRadiusMeters.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getMaxRadiusMeters() { return maxRadiusMeters; }

    /**
     * Thiết lập bán kính giới hạn tối đa (mét) cho vùng địa lý hợp lệ của phiên điểm danh.
     * Nhận vào giá trị Double maxRadiusMeters và gán cho thuộc tính maxRadiusMeters.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }

    /**
     * Kiểm tra tính năng giới hạn vùng địa lý (Geofencing) có đang được kích hoạt cho phiên này hay không.
     * Không nhận tham số đầu vào; xác minh cả vĩ độ, kinh độ và bán kính tối đa đều khác null
     * đồng thời bán kính tối đa lớn hơn 0, trả về true nếu đủ điều kiện và false nếu ngược lại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public boolean isGeofencingEnabled() {
        return latitude != null && longitude != null && maxRadiusMeters != null && maxRadiusMeters > 0;
    }

    /**
     * Lấy thời điểm cập nhật gần nhất của phiên điểm danh.
     * Không nhận tham số đầu vào; trả về updatedAt nếu đã có, ngược lại dùng thời điểm bắt đầu startedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : startedAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho phiên điểm danh.
     * Nhận vào mốc thời gian updatedAt kiểu Instant và cập nhật thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    /**
     * Kiểm tra phiên có thể mở lại (gia hạn đi trễ) không ở mức cơ bản:
     * - Trạng thái phải là EXPIRED (chưa đóng sang CLOSED)
     * - Chưa từng gia hạn lần nào (reopenedAt == null)
     * - Trong vòng 1 giờ tính từ thời điểm mã ban đầu được tạo (startedAt)
     * Lưu ý: SessionService kiểm tra thêm điều kiện thời điểm hiện tại phải nằm trong thời gian buổi học.
     * Không nhận tham số đầu vào, trả về true nếu phiên thỏa mãn các điều kiện mở lại cơ bản, ngược lại trả về false.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public boolean canReopen() {
        if (this.status != SessionStatus.EXPIRED) return false;
        if (this.reopenedAt != null) return false;
        // Mốc thời gian tham chiếu gốc để tính giới hạn 1 giờ cho phép mở lại phiên (ưu tiên startedAt, dự phòng bằng originalExpiredAt)
        Instant createdRef = this.startedAt != null ? this.startedAt : this.originalExpiredAt;
        if (createdRef == null) return false;
        return Instant.now().isBefore(createdRef.plus(1, ChronoUnit.HOURS));
    }

    /**
     * Kiểm tra xem phiên điểm danh hiện đang ở trạng thái đã mở lại (REOPENED) hay không.
     * Không nhận tham số đầu vào, so sánh thuộc tính status với SessionStatus.REOPENED và trả về kết quả boolean.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public boolean isReopened() {
        return this.status == SessionStatus.REOPENED;
    }

    /**
     * Kiểm tra phiên điểm danh hiện còn đang mở (ACTIVE hoặc REOPENED) và mã QR vẫn còn hạn sử dụng hay không.
     * Không nhận tham số đầu vào; kiểm tra trạng thái thuộc ACTIVE/REOPENED và qrExpiresAt lớn hơn thời điểm hiện tại,
     * trả về true nếu sinh viên vẫn có thể quét mã hợp lệ, ngược lại trả về false.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public boolean isActiveAndValid() {
        return (this.status == SessionStatus.ACTIVE || this.status == SessionStatus.REOPENED)
                && this.qrExpiresAt != null
                && this.qrExpiresAt.isAfter(Instant.now());
    }
}
