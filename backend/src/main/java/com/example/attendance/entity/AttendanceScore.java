package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể ánh xạ bảng "attendance_scores" lưu trữ thông tin điểm chuyên cần của sinh viên theo từng buổi học,
 * đảm bảo mỗi cặp buổi học (session_id) và sinh viên (student_id) chỉ có duy nhất một bản ghi điểm.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
@Entity
@Table(name = "attendance_scores",
       uniqueConstraints = @UniqueConstraint(columnNames = {"session_id", "student_id"}))
public class AttendanceScore {

    // Biến lưu mã định danh duy nhất (khóa chính, tự động tăng) của bản ghi điểm chuyên cần trong cơ sở dữ liệu
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Biến tham chiếu đến thực thể buổi học (ClassSession) mà điểm chuyên cần này được tính cho sinh viên
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "session_id", nullable = false)
    private ClassSession session;

    // Biến tham chiếu đến thực thể người dùng (sinh viên) nhận điểm chuyên cần trong buổi học
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    // Biến lưu giá trị điểm số chuyên cần cụ thể của sinh viên trong buổi học (bắt buộc không được rỗng)
    @Column(nullable = false)
    private Double score;

    // Biến lưu chuỗi mô tả lý do chấm điểm hoặc lý do điều chỉnh điểm chuyên cần (nếu có)
    @Column
    private String reason;

    // Biến tham chiếu đến người dùng (giảng viên hoặc quản trị viên) đã thực hiện thao tác điều chỉnh điểm số này
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "adjusted_by")
    private User adjustedBy;

    // Biến lưu mốc thời gian khởi tạo bản ghi điểm chuyên cần trong hệ thống (chỉ ghi một lần khi tạo mới)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Biến lưu mốc thời gian cập nhật gần nhất của bản ghi điểm chuyên cần mỗi khi có thay đổi dữ liệu
    @Column(nullable = false)
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế khởi tạo đối tượng tự động của JPA/Hibernate.
     * Cách hoạt động: Không nhận tham số đầu vào, tạo ra một thể hiện AttendanceScore rỗng với các thuộc tính mặc định.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    public AttendanceScore() {}

    /**
     * Hàm khởi tạo đầy đủ thông tin chính để tạo đối tượng điểm chuyên cần kèm theo mã định danh.
     * Cách hoạt động: Nhận vào id, buổi học (session), sinh viên (student), số điểm (score) và lý do (reason),
     * sau đó gán trực tiếp từng giá trị tham số vào các thuộc tính thành viên tương ứng của đối tượng hiện tại.
     * Tác giả: baodang96
     *
     * @param id mã định danh của bản ghi điểm chuyên cần
     * @param session buổi học gắn với điểm chuyên cần
     * @param student sinh viên được ghi nhận điểm
     * @param score giá trị điểm chuyên cần
     * @param reason lý do ghi nhận hoặc điều chỉnh điểm
     * @author baodang96
     */
    public AttendanceScore(Long id, ClassSession session, User student, Double score, String reason) {
        this.id = id;
        this.session = session;
        this.student = student;
        this.score = score;
        this.reason = reason;
    }

    /**
     * Hàm khởi tạo dùng khi tạo mới bản ghi điểm chuyên cần chưa có mã định danh trong cơ sở dữ liệu.
     * Cách hoạt động: Nhận vào buổi học (session), sinh viên (student), số điểm (score) và lý do (reason),
     * rồi gán các giá trị đầu vào này cho các thuộc tính thành viên tương ứng để chuẩn bị lưu xuống DB.
     * Tác giả: baodang96
     *
     * @param session buổi học gắn với điểm chuyên cần
     * @param student sinh viên được ghi nhận điểm
     * @param score giá trị điểm chuyên cần
     * @param reason lý do ghi nhận hoặc điều chỉnh điểm
     * @author baodang96
     */
    public AttendanceScore(ClassSession session, User student, Double score, String reason) {
        this.session = session;
        this.student = student;
        this.score = score;
        this.reason = reason;
    }

    /**
     * Phương thức vòng đời JPA tự động kích hoạt ngay trước khi thực thể được lưu mới (INSERT) vào cơ sở dữ liệu.
     * Cách hoạt động: Kiểm tra nếu thuộc tính createdAt chưa được gán (bằng null) thì khởi tạo bằng thời điểm hiện tại (Instant.now()),
     * đồng thời luôn cập nhật thuộc tính updatedAt bằng thời điểm hiện tại trước khi ghi vào DB. Không trả về giá trị.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        this.updatedAt = Instant.now();
    }

    /**
     * Phương thức vòng đời JPA tự động kích hoạt ngay trước khi thực thể được cập nhật (UPDATE) trong cơ sở dữ liệu.
     * Cách hoạt động: Không nhận tham số đầu vào, tự động gán lại thuộc tính updatedAt bằng mốc thời gian hệ thống hiện tại (Instant.now())
     * để ghi nhận thời điểm chỉnh sửa mới nhất. Không trả về giá trị.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Phương thức lấy mã định danh duy nhất của bản ghi điểm chuyên cần.
     * Cách hoạt động: Không nhận tham số đầu vào, đọc và trả về trực tiếp giá trị của thuộc tính id hiện tại.
     * Tác giả: baodang96
     *
     * @return mã định danh kiểu Long của bản ghi điểm chuyên cần
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức cập nhật mã định danh cho bản ghi điểm chuyên cần.
     * Cách hoạt động: Nhận vào giá trị id kiểu Long và gán trực tiếp vào thuộc tính thành viên this.id, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param id mã định danh mới cần thiết lập cho bản ghi
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy thông tin buổi học gắn với bản ghi điểm chuyên cần này.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về đối tượng ClassSession đang được lưu ở thuộc tính session.
     * Tác giả: baodang96
     *
     * @return đối tượng buổi học ClassSession liên kết với điểm chuyên cần
     * @author baodang96
     */
    public ClassSession getSession() { return session; }

    /**
     * Phương thức thiết lập hoặc thay đổi buổi học gắn với bản ghi điểm chuyên cần.
     * Cách hoạt động: Nhận đối tượng ClassSession đầu vào và gán trực tiếp cho thuộc tính this.session, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param session đối tượng buổi học cần gán cho bản ghi điểm
     * @author baodang96
     */
    public void setSession(ClassSession session) { this.session = session; }

    /**
     * Phương thức lấy thông tin sinh viên sở hữu bản ghi điểm chuyên cần này.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về đối tượng User đang được lưu trong thuộc tính student.
     * Tác giả: baodang96
     *
     * @return đối tượng User đại diện cho sinh viên được chấm điểm chuyên cần
     * @author baodang96
     */
    public User getStudent() { return student; }

    /**
     * Phương thức gán hoặc cập nhật đối tượng sinh viên cho bản ghi điểm chuyên cần.
     * Cách hoạt động: Nhận đối tượng User (sinh viên) đầu vào và gán vào thuộc tính this.student, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param student đối tượng sinh viên cần liên kết với bản ghi điểm
     * @author baodang96
     */
    public void setStudent(User student) { this.student = student; }

    /**
     * Phương thức lấy giá trị điểm số chuyên cần hiện tại của sinh viên trong buổi học.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về giá trị kiểu Double của thuộc tính score.
     * Tác giả: baodang96
     *
     * @return số điểm chuyên cần kiểu Double
     * @author baodang96
     */
    public Double getScore() { return score; }

    /**
     * Phương thức cập nhật giá trị điểm số chuyên cần cho sinh viên.
     * Cách hoạt động: Nhận giá trị điểm kiểu Double đầu vào và gán trực tiếp cho thuộc tính this.score, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param score số điểm chuyên cần mới cần lưu
     * @author baodang96
     */
    public void setScore(Double score) { this.score = score; }

    /**
     * Phương thức lấy nội dung lý do ghi nhận hoặc điều chỉnh điểm chuyên cần.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về chuỗi ký tự đang lưu trong thuộc tính reason.
     * Tác giả: baodang96
     *
     * @return chuỗi mô tả lý do chấm hoặc sửa điểm chuyên cần
     * @author baodang96
     */
    public String getReason() { return reason; }

    /**
     * Phương thức thiết lập hoặc cập nhật lý do chấm/điều chỉnh điểm chuyên cần.
     * Cách hoạt động: Nhận chuỗi reason đầu vào và gán trực tiếp vào thuộc tính this.reason, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param reason chuỗi lý do ghi nhận hoặc điều chỉnh điểm
     * @author baodang96
     */
    public void setReason(String reason) { this.reason = reason; }

    /**
     * Phương thức lấy thông tin người dùng (giảng viên/quản trị viên) đã thực hiện điều chỉnh điểm chuyên cần.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về đối tượng User đang được tham chiếu bởi thuộc tính adjustedBy.
     * Tác giả: baodang96
     *
     * @return đối tượng User đã điều chỉnh điểm chuyên cần (hoặc null nếu chưa điều chỉnh thủ công)
     * @author baodang96
     */
    public User getAdjustedBy() { return adjustedBy; }

    /**
     * Phương thức ghi nhận người dùng thực hiện việc điều chỉnh điểm chuyên cần.
     * Cách hoạt động: Nhận đối tượng User đầu vào và gán vào thuộc tính this.adjustedBy để lưu vết người chỉnh sửa, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param adjustedBy đối tượng người dùng thực hiện điều chỉnh điểm
     * @author baodang96
     */
    public void setAdjustedBy(User adjustedBy) { this.adjustedBy = adjustedBy; }

    /**
     * Phương thức lấy mốc thời gian tạo mới bản ghi điểm chuyên cần.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về giá trị Instant lưu trong thuộc tính createdAt.
     * Tác giả: baodang96
     *
     * @return mốc thời gian Instant khi bản ghi được khởi tạo
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Phương thức thiết lập mốc thời gian tạo mới cho bản ghi điểm chuyên cần.
     * Cách hoạt động: Nhận đối tượng Instant đầu vào và gán trực tiếp cho thuộc tính this.createdAt, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param createdAt mốc thời gian khởi tạo cần thiết lập
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Phương thức lấy mốc thời gian cập nhật gần nhất của bản ghi điểm chuyên cần.
     * Cách hoạt động: Không nhận tham số đầu vào, trả về giá trị Instant đang lưu trong thuộc tính updatedAt.
     * Tác giả: baodang96
     *
     * @return mốc thời gian Instant của lần chỉnh sửa gần nhất
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt; }

    /**
     * Phương thức cập nhật mốc thời gian chỉnh sửa gần nhất cho bản ghi điểm chuyên cần.
     * Cách hoạt động: Nhận đối tượng Instant đầu vào và gán trực tiếp vào thuộc tính this.updatedAt, không trả về kết quả.
     * Tác giả: baodang96
     *
     * @param updatedAt mốc thời gian cập nhật mới cần gán
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
