package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể đại diện cho bảng đăng ký học phần của sinh viên (student_enrollments),
 * liên kết giữa sinh viên và lớp học phần kèm trạng thái cấm thi và thời gian ghi danh.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
@Entity
@Table(name = "student_enrollments",
       uniqueConstraints = @UniqueConstraint(columnNames = {"course_id", "student_id"}))
public class StudentEnrollment {

    // Khóa chính định danh duy nhất của bản ghi đăng ký lớp học phần (tự động tăng)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Đối tượng lớp học phần (Course) mà sinh viên đăng ký tham gia học (nạp lười LAZY)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course; // Lớp học phần mà sinh viên đăng ký học

    // Đối tượng người dùng mang vai trò sinh viên (User) thực hiện đăng ký vào lớp học phần
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    // Thời điểm sinh viên được ghi danh vào lớp học phần (không cho phép cập nhật lại sau khi tạo)
    @Column(nullable = false, updatable = false)
    private Instant enrolledAt;

    // Cờ đánh dấu trạng thái sinh viên có bị cấm thi ở lớp học phần này do vắng quá quy định hay không (mặc định là false)
    @Column(name = "exam_banned", columnDefinition = "boolean default false")
    private Boolean examBanned = false;

    // Thời điểm cập nhật thông tin đăng ký học phần gần nhất (ví dụ khi thay đổi trạng thái cấm thi)
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho JPA/Hibernate khi khởi tạo thực thể từ cơ sở dữ liệu.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    public StudentEnrollment() {}

    /**
     * Hàm khởi tạo bản ghi đăng ký học phần với đầy đủ ID, lớp học phần và sinh viên.
     * Nhận vào id, course, student để gán cho các thuộc tính tương ứng và đặt mặc định trạng thái cấm thi examBanned là false.
     * Tác giả: baodang96
     *
     * @param id mã định danh của bản ghi đăng ký học phần
     * @param course lớp học phần mà sinh viên đăng ký
     * @param student sinh viên đăng ký vào lớp học phần
     * @author baodang96
     */
    public StudentEnrollment(Long id, Course course, User student) {
        this.id = id;
        this.course = course;
        this.student = student;
        this.examBanned = false;
    }

    /**
     * Hàm khởi tạo bản ghi đăng ký học phần mới chưa có ID từ thông tin lớp học phần và sinh viên.
     * Nhận vào course và student, gán vào thuộc tính đối tượng và khởi tạo mặc định cờ examBanned bằng false.
     * Tác giả: baodang96
     *
     * @param course lớp học phần mà sinh viên đăng ký
     * @param student sinh viên đăng ký vào lớp học phần
     * @author baodang96
     */
    public StudentEnrollment(Course course, User student) {
        this.course = course;
        this.student = student;
        this.examBanned = false;
    }

    /**
     * Phương thức callback của JPA tự động thực thi ngay trước khi thêm mới bản ghi vào cơ sở dữ liệu.
     * Kiểm tra và gán giá trị mặc định cho enrolledAt, updatedAt bằng thời gian hiện tại nếu đang null,
     * đồng thời đảm bảo cờ examBanned được gán false nếu chưa có giá trị.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.enrolledAt == null) {
            this.enrolledAt = Instant.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
        }
        if (this.examBanned == null) {
            this.examBanned = false;
        }
    }

    /**
     * Phương thức callback của JPA tự động thực thi ngay trước khi cập nhật bản ghi trong cơ sở dữ liệu.
     * Tự động làm mới thuộc tính updatedAt bằng mốc thời gian hiện tại của hệ thống.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Phương thức lấy mã định danh (ID) của bản ghi đăng ký học phần.
     * Trả về giá trị thuộc tính id hiện tại.
     * Tác giả: baodang96
     *
     * @return mã định danh của bản ghi đăng ký
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh (ID) cho bản ghi đăng ký học phần.
     * Nhận tham số id đầu vào và gán cho thuộc tính id của đối tượng.
     * Tác giả: baodang96
     *
     * @param id mã định danh mới cần gán
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy thông tin lớp học phần mà sinh viên đã đăng ký.
     * Trả về đối tượng Course liên kết với bản ghi đăng ký này.
     * Tác giả: baodang96
     *
     * @return đối tượng lớp học phần (Course)
     * @author baodang96
     */
    public Course getCourse() { return course; }

    /**
     * Phương thức cập nhật lớp học phần cho bản ghi đăng ký.
     * Nhận đối tượng Course đầu vào và gán vào thuộc tính course của thực thể.
     * Tác giả: baodang96
     *
     * @param course lớp học phần cần liên kết
     * @author baodang96
     */
    public void setCourse(Course course) { this.course = course; }

    /**
     * Phương thức bí danh tương thích ngược (backward-compatibility alias) để lấy thông tin lớp học phần.
     * Hoạt động tương tự getCourse(), trả về trực tiếp thuộc tính course hiện tại.
     * Tác giả: baodang96
     *
     * @return đối tượng lớp học phần (Course)
     * @author baodang96
     */
    // Backward-compatibility alias
    public Course getClassGroup() { return course; }

    /**
     * Phương thức bí danh tương thích ngược (backward-compatibility alias) để gán lớp học phần.
     * Nhận đối tượng Course đầu vào và cập nhật vào thuộc tính course tương tự setCourse().
     * Tác giả: baodang96
     *
     * @param course lớp học phần cần thiết lập
     * @author baodang96
     */
    public void setClassGroup(Course course) { this.course = course; }

    /**
     * Phương thức lấy thông tin sinh viên thuộc bản ghi đăng ký học phần này.
     * Trả về đối tượng User đại diện cho sinh viên đã ghi danh.
     * Tác giả: baodang96
     *
     * @return đối tượng sinh viên (User)
     * @author baodang96
     */
    public User getStudent() { return student; }

    /**
     * Phương thức thiết lập thông tin sinh viên cho bản ghi đăng ký học phần.
     * Nhận đối tượng User đầu vào và gán vào thuộc tính student của thực thể.
     * Tác giả: baodang96
     *
     * @param student đối tượng sinh viên cần liên kết
     * @author baodang96
     */
    public void setStudent(User student) { this.student = student; }

    /**
     * Phương thức lấy thời điểm sinh viên đăng ký vào lớp học phần.
     * Trả về mốc thời gian Instant lưu trong thuộc tính enrolledAt.
     * Tác giả: baodang96
     *
     * @return thời điểm ghi danh vào lớp học phần
     * @author baodang96
     */
    public Instant getEnrolledAt() { return enrolledAt; }

    /**
     * Phương thức thiết lập thời điểm sinh viên đăng ký vào lớp học phần.
     * Nhận giá trị Instant đầu vào và gán cho thuộc tính enrolledAt.
     * Tác giả: baodang96
     *
     * @param enrolledAt thời điểm ghi danh cần thiết lập
     * @author baodang96
     */
    public void setEnrolledAt(Instant enrolledAt) { this.enrolledAt = enrolledAt; }

    /**
     * Phương thức kiểm tra trạng thái cấm thi của sinh viên trong lớp học phần.
     * Kiểm tra an toàn null: trả về true chỉ khi thuộc tính examBanned khác null và mang giá trị true, ngược lại trả về false.
     * Tác giả: baodang96
     *
     * @return true nếu sinh viên bị cấm thi, false nếu đủ điều kiện dự thi
     * @author baodang96
     */
    public Boolean getExamBanned() { return examBanned != null && examBanned; }

    /**
     * Phương thức cập nhật trạng thái cấm thi cho sinh viên trong lớp học phần.
     * Nhận giá trị Boolean examBanned đầu vào và gán vào thuộc tính examBanned của thực thể.
     * Tác giả: baodang96
     *
     * @param examBanned trạng thái cấm thi cần cập nhật
     * @author baodang96
     */
    public void setExamBanned(Boolean examBanned) { this.examBanned = examBanned; }

    /**
     * Phương thức lấy thời điểm cập nhật gần nhất của bản ghi đăng ký học phần.
     * Kiểm tra nếu thuộc tính updatedAt khác null thì trả về updatedAt, nếu chưa có thì trả về thời điểm ghi danh enrolledAt làm giá trị dự phòng.
     * Tác giả: baodang96
     *
     * @return thời điểm cập nhật gần nhất hoặc thời điểm ghi danh ban đầu
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : enrolledAt; }

    /**
     * Phương thức thiết lập thời điểm cập nhật gần nhất cho bản ghi đăng ký học phần.
     * Nhận giá trị Instant đầu vào và gán trực tiếp cho thuộc tính updatedAt.
     * Tác giả: baodang96
     *
     * @param updatedAt thời điểm cập nhật cần thiết lập
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
