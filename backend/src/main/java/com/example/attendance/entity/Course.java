package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Học phần / Lớp học phần (Course Section).
 * - Thuộc một Môn học (Subject)
 * - Thuộc một Học kỳ (Semester)
 * - Có Tên lớp học phần (name: nhập tùy ý, không trùng lặp nếu cùng môn học và học kỳ)
 * - Có Giảng viên phụ trách (lecturer)
 * - Có thuộc tính is_active: tự động false nếu học kỳ đã kết thúc (so với semester.end_date)
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "courses", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"semester_id", "subject_id", "name"})
})
public class Course {

    // Khóa chính định danh duy nhất của lớp học phần (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Mã lớp học phần hoặc mã môn học lưu trữ để tra cứu và hiển thị nhanh
    @Column(name = "code")
    private String code;

    // Môn học gốc mà lớp học phần này giảng dạy (chứa mã môn, tên môn, khoa quản lý)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject; // Môn học (Mã môn, Tên môn, Khoa)

    // Học kỳ diễn ra lớp học phần này (dùng để phân loại theo kỳ và kiểm tra ngày kết thúc)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "semester_id")
    private Semester semester; // Học kỳ

    // Tên lớp học phần cụ thể (ví dụ: DHKTPM17A - Nhóm 1, LHP01,...)
    @Column(nullable = false)
    private String name; // Tên lớp học phần (vd: DHKTPM17A - Nhóm 1, LHP01,...)

    // Tài khoản giảng viên được phân công phụ trách giảng dạy lớp học phần
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "lecturer_id")
    private User lecturer; // Giảng viên phụ trách

    // Tổng số buổi học dự kiến của lớp học phần (mặc định là 15 buổi)
    @Column(name = "total_sessions", nullable = false)
    private Integer totalSessions = 15;

    // Tổng số tiết học quy định của lớp học phần (mặc định là 45 tiết)
    @Column(name = "total_periods", nullable = false)
    private Integer totalPeriods = 45;

    // Cờ đánh dấu lớp học phần còn đang trong thời gian hoạt động hay không (mặc định true)
    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    // Trạng thái kích hoạt / vô hiệu hóa thủ công của lớp học phần trong hệ thống (mặc định true)
    @Column(name = "status", nullable = false)
    private Boolean status = true;

    // Thời điểm bản ghi lớp học phần được tạo lần đầu (không cho phép sửa đổi)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm bản ghi lớp học phần được chỉnh sửa gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Constructor mặc định không tham số phục vụ cho JPA/Hibernate khi ánh xạ dữ liệu từ CSDL.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Course() {}

    /**
     * Constructor khởi tạo lớp học phần đầy đủ kèm ID (thường dùng trong kiểm thử hoặc khởi tạo đối tượng có sẵn ID).
     * Nhận vào id, subject, name, semester, lecturer, totalSessions; nếu totalSessions là null sẽ gán mặc định 15,
     * đồng thời bật cờ isActive và status thành true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Mã định danh lớp học phần
     * @param subject Môn học của lớp học phần
     * @param name Tên lớp học phần
     * @param semester Học kỳ diễn ra lớp học phần
     * @param lecturer Giảng viên phụ trách
     * @param totalSessions Tổng số buổi học
     */
    public Course(Long id, Subject subject, String name, Semester semester, User lecturer, Integer totalSessions) {
        this.id = id;
        this.subject = subject;
        this.name = name;
        this.semester = semester;
        this.lecturer = lecturer;
        this.totalSessions = totalSessions != null ? totalSessions : 15;
        this.isActive = true;
        this.status = true;
    }

    /**
     * Constructor khởi tạo lớp học phần mới khi chưa truyền mã code riêng.
     * Nhận vào subject, name, semester, lecturer, totalSessions; chuẩn hóa totalSessions (nếu null hoặc không dương thì lấy 15),
     * bật status và isActive thành true, đồng thời tự động lấy mã code từ đối tượng subject nếu có.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param subject Môn học của lớp học phần
     * @param name Tên lớp học phần
     * @param semester Học kỳ diễn ra lớp học phần
     * @param lecturer Giảng viên phụ trách
     * @param totalSessions Tổng số buổi học
     */
    public Course(Subject subject, String name, Semester semester, User lecturer, Integer totalSessions) {
        this.subject = subject;
        this.name = name;
        this.semester = semester;
        this.lecturer = lecturer;
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
        this.status = true;
        this.isActive = true;
        this.code = subject != null ? subject.getCode() : null;
    }

    /**
     * Constructor khởi tạo lớp học phần mới có chỉ định rõ mã code lớp học phần.
     * Nhận vào subject, name, code, semester, lecturer, totalSessions; chuẩn hóa totalSessions về mặc định 15 nếu không hợp lệ,
     * và đặt mặc định status = true, isActive = true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param subject Môn học của lớp học phần
     * @param name Tên lớp học phần
     * @param code Mã lớp học phần tùy chỉnh
     * @param semester Học kỳ diễn ra lớp học phần
     * @param lecturer Giảng viên phụ trách
     * @param totalSessions Tổng số buổi học
     */
    public Course(Subject subject, String name, String code, Semester semester, User lecturer, Integer totalSessions) {
        this.subject = subject;
        this.name = name;
        this.code = code;
        this.semester = semester;
        this.lecturer = lecturer;
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
        this.status = true;
        this.isActive = true;
    }

    /**
     * Hàm callback JPA tự động chạy trước khi thêm mới bản ghi lớp học phần vào CSDL.
     * Thiết lập giá trị mặc định cho createdAt, updatedAt (thời gian hiện tại), status (true),
     * totalSessions (15 nếu chưa hợp lệ), totalPeriods (totalSessions * 3 nếu chưa hợp lệ),
     * isActive (true), và tự động đồng bộ mã code từ môn học (subject) nếu code đang trống.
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
        if (this.status == null) {
            this.status = true;
        }
        if (this.totalSessions == null || this.totalSessions <= 0) {
            this.totalSessions = 15;
        }
        if (this.totalPeriods == null || this.totalPeriods <= 0) {
            this.totalPeriods = this.totalSessions * 3;
        }
        if (this.isActive == null) {
            this.isActive = true;
        }
        if (this.code == null || this.code.isBlank()) {
            if (this.subject != null && this.subject.getCode() != null) {
                this.code = this.subject.getCode();
            }
        }
    }

    /**
     * Hàm callback JPA tự động chạy trước khi cập nhật bản ghi lớp học phần trong CSDL.
     * Cập nhật lại thời gian updatedAt thành thời điểm hiện tại và bổ sung mã code từ môn học nếu code bị để trống.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
        if (this.code == null || this.code.isBlank()) {
            if (this.subject != null && this.subject.getCode() != null) {
                this.code = this.subject.getCode();
            }
        }
    }

    /**
     * Tự động tính toán và kiểm tra trạng thái hoạt động thực tế của lớp học phần.
     * Nếu status bị tắt (false) thì trả về false; nếu học kỳ có ngày kết thúc (endDate) đã qua so với ngày hiện tại
     * theo múi giờ Việt Nam (VN_ZONE) thì trả về false; ngược lại trả về giá trị isActive (mặc định true nếu null).
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return true nếu lớp học phần đang hoạt động, false nếu đã ngừng hoặc kết thúc học kỳ
     */
    public boolean calculateIsActive() {
        if (Boolean.FALSE.equals(this.status)) return false;
        if (this.semester != null && this.semester.getEndDate() != null) {
            if (this.semester.getEndDate().isBefore(LocalDate.now(com.example.attendance.service.CourseLessonService.VN_ZONE))) {
                return false;
            }
        }
        return this.isActive != null ? this.isActive : true;
    }

    /**
     * Lấy mã định danh duy nhất (ID) của lớp học phần.
     * Không nhận tham số, trả về giá trị thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của lớp học phần kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho lớp học phần.
     * Nhận vào id kiểu Long và gán vào thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy mã lớp học phần để hiển thị hoặc tra cứu.
     * Nếu thuộc tính code có giá trị khác rỗng thì trả về code; nếu không sẽ lấy mã từ đối tượng subject,
     * hoặc trả về chuỗi rỗng nếu subject cũng là null.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi mã lớp học phần hoặc mã môn học
     */
    public String getCode() {
        return (code != null && !code.isBlank()) ? code : (subject != null ? subject.getCode() : "");
    }

    /**
     * Thiết lập mã code cho lớp học phần.
     * Nhận vào chuỗi code và gán trực tiếp cho thuộc tính code.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param code Chuỗi mã lớp học phần cần gán
     */
    public void setCode(String code) { this.code = code; }

    /**
     * Lấy đối tượng môn học (Subject) mà lớp học phần này thuộc về.
     * Không nhận tham số, trả về thuộc tính subject.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng Subject của lớp học phần
     */
    public Subject getSubject() { return subject; }

    /**
     * Thiết lập môn học (Subject) cho lớp học phần.
     * Nhận vào đối tượng Subject và gán cho thuộc tính subject.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param subject Đối tượng Subject cần gán
     */
    public void setSubject(Subject subject) { this.subject = subject; }

    /**
     * Lấy thông tin học kỳ (Semester) diễn ra lớp học phần.
     * Không nhận tham số, trả về thuộc tính semester.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng Semester của lớp học phần
     */
    public Semester getSemester() { return semester; }

    /**
     * Thiết lập học kỳ (Semester) cho lớp học phần.
     * Nhận vào đối tượng Semester và gán cho thuộc tính semester.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param semester Đối tượng Semester cần gán
     */
    public void setSemester(Semester semester) { this.semester = semester; }

    /**
     * Lấy tên của lớp học phần.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính name.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tên lớp học phần
     */
    public String getName() { return name; }

    /**
     * Thiết lập tên cho lớp học phần.
     * Nhận vào chuỗi name và gán cho thuộc tính name.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param name Tên lớp học phần cần thiết lập
     */
    public void setName(String name) { this.name = name; }

    /**
     * Lấy thông tin giảng viên phụ trách lớp học phần.
     * Không nhận tham số, trả về đối tượng User của giảng viên.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng User của giảng viên phụ trách
     */
    public User getLecturer() { return lecturer; }

    /**
     * Thiết lập giảng viên phụ trách cho lớp học phần.
     * Nhận vào đối tượng User của giảng viên và gán cho thuộc tính lecturer.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param lecturer Đối tượng User của giảng viên cần gán
     */
    public void setLecturer(User lecturer) { this.lecturer = lecturer; }

    /**
     * Lấy tổng số buổi học của lớp học phần.
     * Kiểm tra nếu totalSessions khác null thì trả về giá trị đó, ngược lại trả về giá trị mặc định 15.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tổng số buổi học kiểu Integer
     */
    public Integer getTotalSessions() { return totalSessions != null ? totalSessions : 15; }

    /**
     * Thiết lập tổng số buổi học cho lớp học phần.
     * Nhận vào totalSessions; nếu khác null và lớn hơn 0 thì gán giá trị đó, ngược lại gán mặc định là 15.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param totalSessions Tổng số buổi học cần thiết lập
     */
    public void setTotalSessions(Integer totalSessions) {
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
    }

    /**
     * Lấy tổng số tiết học của lớp học phần.
     * Nếu totalPeriods khác null thì trả về giá trị đó, ngược lại tự động tính bằng tổng số buổi nhân 3.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tổng số tiết học kiểu Integer
     */
    public Integer getTotalPeriods() { return totalPeriods != null ? totalPeriods : (getTotalSessions() * 3); }

    /**
     * Thiết lập tổng số tiết học cho lớp học phần.
     * Nhận vào totalPeriods; nếu hợp lệ (khác null và lớn hơn 0) thì gán trực tiếp, ngược lại tính bằng getTotalSessions() * 3.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param totalPeriods Tổng số tiết học cần thiết lập
     */
    public void setTotalPeriods(Integer totalPeriods) {
        this.totalPeriods = (totalPeriods != null && totalPeriods > 0) ? totalPeriods : (getTotalSessions() * 3);
    }

    /**
     * Lấy trạng thái đang hoạt động của lớp học phần.
     * Ủy quyền gọi hàm calculateIsActive() để đánh giá kết hợp cả status, ngày kết thúc học kỳ và cờ isActive.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Boolean biểu thị lớp học phần có đang hoạt động hay không
     */
    public Boolean getIsActive() { return calculateIsActive(); }

    /**
     * Thiết lập cờ trạng thái hoạt động (isActive) cho lớp học phần.
     * Nhận vào giá trị Boolean và gán cho thuộc tính isActive.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param isActive Giá trị trạng thái hoạt động cần gán
     */
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    /**
     * Lấy trạng thái kích hoạt (status) của lớp học phần.
     * Trả về giá trị của thuộc tính status, nếu đang là null thì trả về mặc định true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Trạng thái kích hoạt kiểu Boolean
     */
    public Boolean getStatus() { return status != null ? status : true; }

    /**
     * Thiết lập trạng thái kích hoạt (status) cho lớp học phần.
     * Nhận vào giá trị Boolean và gán vào thuộc tính status.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param status Trạng thái kích hoạt cần gán
     */
    public void setStatus(Boolean status) { this.status = status; }

    /**
     * Lấy thời điểm tạo bản ghi lớp học phần.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm tạo kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm tạo bản ghi lớp học phần.
     * Nhận vào giá trị Instant và gán cho thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm tạo cần gán
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của bản ghi lớp học phần.
     * Nếu updatedAt khác null thì trả về updatedAt, ngược lại trả về thời điểm khởi tạo createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm cập nhật gần nhất kiểu Instant
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho bản ghi lớp học phần.
     * Nhận vào giá trị Instant và gán cho thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param updatedAt Thời điểm cập nhật cần gán
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
