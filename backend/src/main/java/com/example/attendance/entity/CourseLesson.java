package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Buổi học theo lịch của một Lớp học phần (Course).
 * - Mỗi lớp học phần có danh sách các buổi học (Buổi 1 .. Buổi N)
 * - Mỗi buổi học bao gồm: ngày học, số tiết học, tiết bắt đầu, tiết kết thúc (= startPeriod + numPeriods - 1)
 * - Tự động sắp xếp theo thời gian diễn ra tăng dần (lessonDate ASC, startPeriod ASC)
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "course_lessons", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"course_id", "lesson_order"})
})
public class CourseLesson {

    // Khóa chính định danh duy nhất của buổi học theo lịch (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Lớp học phần mà buổi học này trực thuộc (quan hệ nhiều-một, tải lười LAZY để tối ưu hiệu năng)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    // Số thứ tự của buổi học trong lớp học phần (ví dụ: 1, 2, ..., N; không trùng trong cùng một lớp)
    @Column(name = "lesson_order", nullable = false)
    private Integer lessonOrder;

    // Ngày diễn ra buổi học theo lịch giảng dạy
    @Column(name = "lesson_date", nullable = false)
    private LocalDate lessonDate;

    // Số lượng tiết học diễn ra trong buổi học này
    @Column(name = "num_periods", nullable = false)
    private Integer numPeriods;

    // Tiết bắt đầu của buổi học trong ngày (ví dụ: tiết 1, tiết 4, tiết 7,...)
    @Column(name = "start_period", nullable = false)
    private Integer startPeriod;

    // Tiết kết thúc của buổi học trong ngày (được tính bằng startPeriod + numPeriods - 1)
    @Column(name = "end_period", nullable = false)
    private Integer endPeriod;

    // Thời điểm bản ghi lịch buổi học được khởi tạo lần đầu (không cho phép cập nhật lại)
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm bản ghi lịch buổi học được chỉnh sửa gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Constructor mặc định không tham số phục vụ cho JPA/Hibernate khi khởi tạo thực thể.
     * Tác giả: baodang96
     * @author baodang96
     */
    public CourseLesson() {}

    /**
     * Constructor khởi tạo buổi học theo lịch với đầy đủ thông tin lớp học phần, thứ tự buổi, ngày học, số tiết và tiết bắt đầu.
     * Tự động tính toán tiết kết thúc (endPeriod = startPeriod + numPeriods - 1) nếu cả startPeriod và numPeriods đều khác null.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param course Lớp học phần sở hữu buổi học
     * @param lessonOrder Thứ tự của buổi học trong lớp
     * @param lessonDate Ngày diễn ra buổi học
     * @param numPeriods Số tiết của buổi học
     * @param startPeriod Tiết bắt đầu của buổi học
     */
    public CourseLesson(Course course, Integer lessonOrder, LocalDate lessonDate, Integer numPeriods, Integer startPeriod) {
        this.course = course;
        this.lessonOrder = lessonOrder;
        this.lessonDate = lessonDate;
        this.numPeriods = numPeriods;
        this.startPeriod = startPeriod;
        this.endPeriod = (startPeriod != null && numPeriods != null) ? (startPeriod + numPeriods - 1) : startPeriod;
    }

    /**
     * Hàm callback JPA tự động kích hoạt trước khi thêm mới bản ghi buổi học vào CSDL.
     * Gán mốc thời gian hiện tại cho createdAt và updatedAt nếu đang null, đồng thời tính lại endPeriod từ startPeriod và numPeriods.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        // Biến lưu mốc thời gian hệ thống hiện tại để dùng chung cho cả createdAt và updatedAt
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = now;
        if (this.startPeriod != null && this.numPeriods != null) {
            this.endPeriod = this.startPeriod + this.numPeriods - 1;
        }
    }

    /**
     * Hàm callback JPA tự động kích hoạt trước khi cập nhật bản ghi buổi học trong CSDL.
     * Làm mới thời gian updatedAt thành thời điểm hiện tại và đồng bộ lại giá trị endPeriod theo startPeriod và numPeriods.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
        if (this.startPeriod != null && this.numPeriods != null) {
            this.endPeriod = this.startPeriod + this.numPeriods - 1;
        }
    }

    /**
     * Lấy mã định danh duy nhất (ID) của buổi học theo lịch.
     * Không nhận tham số, trả về giá trị thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của buổi học kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho buổi học theo lịch.
     * Nhận vào id kiểu Long và gán cho thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy thông tin lớp học phần mà buổi học này trực thuộc.
     * Không nhận tham số, trả về đối tượng Course lưu trong thuộc tính course.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng Course của buổi học
     */
    public Course getCourse() { return course; }

    /**
     * Thiết lập lớp học phần sở hữu buổi học này.
     * Nhận vào đối tượng Course và gán vào thuộc tính course.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param course Đối tượng Course cần gán
     */
    public void setCourse(Course course) { this.course = course; }

    /**
     * Lấy số thứ tự của buổi học trong danh sách lịch học của lớp học phần.
     * Không nhận tham số, trả về giá trị nguyên lessonOrder.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Số thứ tự buổi học kiểu Integer
     */
    public Integer getLessonOrder() { return lessonOrder; }

    /**
     * Thiết lập số thứ tự của buổi học trong lớp học phần.
     * Nhận vào số nguyên lessonOrder và gán vào thuộc tính lessonOrder.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param lessonOrder Số thứ tự buổi học cần thiết lập
     */
    public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

    /**
     * Lấy ngày diễn ra buổi học theo lịch.
     * Không nhận tham số, trả về đối tượng LocalDate của thuộc tính lessonDate.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Ngày học kiểu LocalDate
     */
    public LocalDate getLessonDate() { return lessonDate; }

    /**
     * Thiết lập ngày diễn ra cho buổi học theo lịch.
     * Nhận vào đối tượng LocalDate và gán cho thuộc tính lessonDate.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param lessonDate Ngày học cần thiết lập
     */
    public void setLessonDate(LocalDate lessonDate) { this.lessonDate = lessonDate; }

    /**
     * Lấy số lượng tiết học của buổi học.
     * Không nhận tham số, trả về giá trị thuộc tính numPeriods.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Số tiết học kiểu Integer
     */
    public Integer getNumPeriods() { return numPeriods; }

    /**
     * Thiết lập số lượng tiết học cho buổi học và tự động cập nhật lại tiết kết thúc.
     * Gán tham số numPeriods cho thuộc tính numPeriods; nếu cả startPeriod và numPeriods đều khác null
     * thì tính lại endPeriod = startPeriod + numPeriods - 1.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param numPeriods Số tiết học mới cần thiết lập
     */
    public void setNumPeriods(Integer numPeriods) {
        this.numPeriods = numPeriods;
        if (this.startPeriod != null && numPeriods != null) {
            this.endPeriod = this.startPeriod + numPeriods - 1;
        }
    }

    /**
     * Lấy tiết bắt đầu của buổi học.
     * Không nhận tham số, trả về giá trị thuộc tính startPeriod.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tiết bắt đầu kiểu Integer
     */
    public Integer getStartPeriod() { return startPeriod; }

    /**
     * Thiết lập tiết bắt đầu cho buổi học và tự động tính lại tiết kết thúc.
     * Gán tham số startPeriod cho thuộc tính startPeriod; nếu cả startPeriod và numPeriods đều khác null
     * thì cập nhật endPeriod = startPeriod + numPeriods - 1.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param startPeriod Tiết bắt đầu mới cần thiết lập
     */
    public void setStartPeriod(Integer startPeriod) {
        this.startPeriod = startPeriod;
        if (startPeriod != null && this.numPeriods != null) {
            this.endPeriod = startPeriod + this.numPeriods - 1;
        }
    }

    /**
     * Lấy tiết kết thúc của buổi học.
     * Không nhận tham số, trả về giá trị thuộc tính endPeriod.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tiết kết thúc kiểu Integer
     */
    public Integer getEndPeriod() { return endPeriod; }

    /**
     * Thiết lập trực tiếp tiết kết thúc cho buổi học.
     * Nhận vào giá trị nguyên endPeriod và gán vào thuộc tính endPeriod.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param endPeriod Tiết kết thúc cần thiết lập
     */
    public void setEndPeriod(Integer endPeriod) { this.endPeriod = endPeriod; }

    /**
     * Lấy thời điểm khởi tạo bản ghi buổi học.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm tạo kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm khởi tạo bản ghi buổi học.
     * Nhận vào đối tượng Instant và gán vào thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm tạo cần gán
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của bản ghi buổi học.
     * Nếu updatedAt khác null thì trả về updatedAt, ngược lại trả về thời điểm khởi tạo createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm cập nhật gần nhất kiểu Instant
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho bản ghi buổi học.
     * Nhận vào đối tượng Instant và gán cho thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param updatedAt Thời điểm cập nhật cần gán
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
