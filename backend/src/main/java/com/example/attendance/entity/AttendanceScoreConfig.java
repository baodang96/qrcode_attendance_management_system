package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể cấu hình quy tắc tính điểm chuyên cần cho từng lớp học phần (Course).
 * Quản lý trạng thái bật/tắt tính điểm tự động, điểm gốc mặc định, mức trừ điểm khi vắng mặt và khi đi trễ.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "attendance_score_configs")
public class AttendanceScoreConfig {

    // Khóa chính định danh duy nhất của bản ghi cấu hình điểm chuyên cần, tự động tăng
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Lớp học phần áp dụng cấu hình điểm chuyên cần này (quan hệ 1-1 duy nhất với Course)
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false, unique = true)
    private Course course; // Cấu hình điểm chuyên cần cho học phần

    // Cờ đánh dấu bật hoặc tắt tính năng chấm điểm chuyên cần tự động cho học phần (mặc định là tắt)
    @Column(nullable = false)
    private Boolean enabled = false;

    // Điểm chuyên cần khởi điểm mặc định của mỗi sinh viên (mặc định là 10.0 điểm)
    @Column(nullable = false)
    private Double defaultScore = 10.0;

    // Số điểm bị trừ mỗi lần sinh viên vắng mặt không phép trong buổi học (mặc định trừ 1.0 điểm)
    @Column(nullable = false)
    private Double absentPenalty = 1.0;

    // Số điểm bị trừ mỗi lần sinh viên điểm danh muộn/đi trễ (mặc định trừ 0.5 điểm)
    @Column(nullable = false)
    private Double latePenalty = 0.5;

    // Thời điểm khởi tạo bản ghi cấu hình điểm chuyên cần (không được cập nhật lại)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm cập nhật bản ghi cấu hình điểm chuyên cần lần gần nhất
    @Column(nullable = false)
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho cơ chế ORM của JPA/Hibernate.
     * Không nhận tham số đầu vào và tạo đối tượng AttendanceScoreConfig với các giá trị mặc định.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceScoreConfig() {}

    /**
     * Hàm khởi tạo cấu hình điểm chuyên cần với mã id và lớp học phần chỉ định.
     * Nhận vào id và đối tượng Course; gán các thông số mặc định gồm enabled = false,
     * defaultScore = 10.0, absentPenalty = 1.0 và latePenalty = 0.5.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceScoreConfig(Long id, Course course) {
        this.id = id;
        this.course = course;
        this.enabled = false;
        this.defaultScore = 10.0;
        this.absentPenalty = 1.0;
        this.latePenalty = 0.5;
    }

    /**
     * Hàm khởi tạo cấu hình điểm chuyên cần mới cho một lớp học phần cụ thể (chưa có id).
     * Nhận vào đối tượng Course và thiết lập các ngưỡng điểm/mức phạt mặc định ban đầu.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceScoreConfig(Course course) {
        this.course = course;
        this.enabled = false;
        this.defaultScore = 10.0;
        this.absentPenalty = 1.0;
        this.latePenalty = 0.5;
    }

    /**
     * Phương thức callback của JPA tự động kích hoạt trước khi thêm mới (persist) bản ghi vào DB.
     * Gán thời gian hiện tại cho createdAt (nếu đang null) và cập nhật thời gian hiện tại cho updatedAt.
     *
     * Tác giả: baodang96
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
     * Phương thức callback của JPA tự động kích hoạt trước khi cập nhật (update) bản ghi trong DB.
     * Làm mới giá trị updatedAt bằng thời điểm hệ thống hiện tại.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Lấy mã định danh khóa chính (id) của cấu hình điểm chuyên cần.
     * Không nhận tham số đầu vào, trả về giá trị Long là id của cấu hình.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh khóa chính (id) cho cấu hình điểm chuyên cần.
     * Nhận vào tham số id kiểu Long và cập nhật thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy lớp học phần gắn với cấu hình điểm chuyên cần này.
     * Không nhận tham số đầu vào, trả về đối tượng Course tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Course getCourse() { return course; }

    /**
     * Thiết lập lớp học phần áp dụng cấu hình điểm chuyên cần này.
     * Nhận vào đối tượng Course và gán cho thuộc tính course.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCourse(Course course) { this.course = course; }

    // Compatibility aliases
    /**
     * Phương thức bí danh tương thích ngược dùng để lấy lớp học phần (trả về thuộc tính course).
     * Không nhận tham số đầu vào, trả về đối tượng Course hiện tại của cấu hình.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Course getClassGroup() { return course; }

    /**
     * Phương thức bí danh tương thích ngược dùng để thiết lập lớp học phần (gán vào thuộc tính course).
     * Nhận vào đối tượng Course và cập nhật cho thuộc tính course của cấu hình.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setClassGroup(Course course) { this.course = course; }

    /**
     * Kiểm tra cấu hình tính điểm chuyên cần có đang được kích hoạt hay không.
     * Không nhận tham số đầu vào; kiểm tra an toàn khác null và trả về true nếu enabled đang bật, ngược lại false.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getEnabled() { return enabled != null && enabled; }

    /**
     * Thiết lập trạng thái bật hoặc tắt cấu hình tính điểm chuyên cần.
     * Nhận vào giá trị Boolean enabled và gán cho thuộc tính enabled.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    /**
     * Lấy mức điểm chuyên cần khởi điểm mặc định của học phần.
     * Không nhận tham số đầu vào, trả về giá trị số thực Double của thuộc tính defaultScore.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getDefaultScore() { return defaultScore; }

    /**
     * Thiết lập mức điểm chuyên cần khởi điểm mặc định cho học phần.
     * Nhận vào giá trị Double defaultScore và cập nhật thuộc tính defaultScore.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    /**
     * Lấy mức điểm trừ cho mỗi lần sinh viên vắng mặt.
     * Không nhận tham số đầu vào, trả về giá trị Double của thuộc tính absentPenalty.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getAbsentPenalty() { return absentPenalty; }

    /**
     * Thiết lập mức điểm trừ cho mỗi lần sinh viên vắng mặt.
     * Nhận vào giá trị Double absentPenalty và gán cho thuộc tính absentPenalty.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setAbsentPenalty(Double absentPenalty) { this.absentPenalty = absentPenalty; }

    /**
     * Lấy mức điểm trừ cho mỗi lần sinh viên đi trễ.
     * Không nhận tham số đầu vào, trả về giá trị Double của thuộc tính latePenalty.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLatePenalty() { return latePenalty; }

    /**
     * Thiết lập mức điểm trừ cho mỗi lần sinh viên đi trễ.
     * Nhận vào giá trị Double latePenalty và cập nhật thuộc tính latePenalty.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLatePenalty(Double latePenalty) { this.latePenalty = latePenalty; }

    /**
     * Lấy thời điểm khởi tạo bản ghi cấu hình điểm chuyên cần.
     * Không nhận tham số đầu vào, trả về đối tượng Instant lưu thời điểm tạo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm khởi tạo cho bản ghi cấu hình điểm chuyên cần.
     * Nhận vào mốc thời gian createdAt kiểu Instant và gán cho thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của cấu hình điểm chuyên cần.
     * Không nhận tham số đầu vào, trả về đối tượng Instant biểu thị lần chỉnh sửa cuối.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho cấu hình điểm chuyên cần.
     * Nhận vào mốc thời gian updatedAt kiểu Instant và cập nhật thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
