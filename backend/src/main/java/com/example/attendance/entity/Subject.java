package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể đại diện cho bảng môn học (subjects) trong cơ sở dữ liệu,
 * lưu trữ thông tin mã môn, tên môn, khoa quản lý, số tín chỉ và trạng thái hoạt động.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
@Entity
@Table(name = "subjects")
public class Subject {

    // Khóa chính định danh duy nhất của môn học trong cơ sở dữ liệu (tự động tăng)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Mã môn học duy nhất dùng để tra cứu và phân biệt các học phần (ví dụ: 4203001, CS201)
    @Column(nullable = false, unique = true)
    private String code; // Mã môn học, vd: 4203001, CS201

    // Tên đầy đủ của môn học hiển thị trên giao diện và lịch học (ví dụ: Lập Trình Web)
    @Column(nullable = false)
    private String name; // Tên môn học, vd: Lập Trình Web (Java Spring)

    // Đối tượng Khoa (Department) trực tiếp quản lý chuyên môn của môn học này (nạp EAGER)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department; // Mỗi môn học thuộc một khoa duy nhất

    // Số lượng tín chỉ của môn học dùng để tính khối lượng học tập (mặc định là 3 tín chỉ)
    @Column(name = "credits", nullable = false)
    private Integer credits = 3;

    // Trạng thái hoạt động của môn học (true: đang giảng dạy/mở lớp, false: ngừng sử dụng)
    @Column(name = "status", nullable = false)
    private Boolean status = true;

    // Thời điểm bản ghi môn học được tạo lần đầu trong cơ sở dữ liệu (không cho phép ghi đè khi update)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm thông tin môn học được chỉnh sửa cập nhật lần gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho cơ chế khởi tạo đối tượng của JPA/Hibernate.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    public Subject() {}

    /**
     * Hàm khởi tạo đầy đủ thông tin môn học bao gồm ID, mã môn, tên môn, khoa quản lý và số tín chỉ.
     * Kiểm tra tham số credits: nếu hợp lệ (khác null và lớn hơn 0) thì lấy giá trị truyền vào, ngược lại gán mặc định là 3,
     * đồng thời bật trạng thái hoạt động status thành true.
     * Tác giả: baodang96
     *
     * @param id mã định danh của môn học
     * @param code mã môn học duy nhất
     * @param name tên môn học
     * @param department khoa quản lý môn học
     * @param credits số tín chỉ của môn học
     * @author baodang96
     */
    public Subject(Long id, String code, String name, Department department, Integer credits) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.department = department;
        this.credits = (credits != null && credits > 0) ? credits : 3;
        this.status = true;
    }

    /**
     * Hàm khởi tạo môn học mới chưa có ID (dùng khi tạo mới môn học trước khi lưu vào cơ sở dữ liệu).
     * Gán mã môn, tên môn, khoa quản lý; kiểm tra nếu credits lớn hơn 0 thì sử dụng, nếu không hợp lệ thì đặt mặc định là 3 tín chỉ,
     * và khởi tạo trạng thái hoạt động status bằng true.
     * Tác giả: baodang96
     *
     * @param code mã môn học duy nhất
     * @param name tên môn học
     * @param department khoa quản lý môn học
     * @param credits số tín chỉ của môn học
     * @author baodang96
     */
    public Subject(String code, String name, Department department, Integer credits) {
        this.code = code;
        this.name = name;
        this.department = department;
        this.credits = (credits != null && credits > 0) ? credits : 3;
        this.status = true;
    }

    /**
     * Phương thức callback của JPA tự động chạy trước khi lưu mới thực thể môn học vào cơ sở dữ liệu.
     * Thiết lập giá trị mặc định cho createdAt và updatedAt bằng thời gian hiện tại nếu đang null,
     * đặt status mặc định là true nếu null, và chuẩn hóa số tín chỉ credits về 3 nếu đang null hoặc nhỏ hơn hay bằng 0.
     * Tác giả: baodang96
     *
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
        if (this.credits == null || this.credits <= 0) {
            this.credits = 3;
        }
    }

    /**
     * Phương thức callback của JPA tự động chạy trước khi cập nhật bản ghi môn học trong cơ sở dữ liệu.
     * Cập nhật thuộc tính updatedAt thành thời điểm hiện tại của hệ thống.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Phương thức lấy mã định danh (ID) của môn học.
     * Trả về giá trị thuộc tính id hiện tại của đối tượng.
     * Tác giả: baodang96
     *
     * @return mã định danh của môn học
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức cập nhật mã định danh (ID) cho môn học.
     * Nhận tham số id đầu vào và gán vào thuộc tính id của thực thể.
     * Tác giả: baodang96
     *
     * @param id mã định danh mới cần gán
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy mã môn học.
     * Trả về chuỗi mã môn học lưu trong thuộc tính code.
     * Tác giả: baodang96
     *
     * @return mã môn học
     * @author baodang96
     */
    public String getCode() { return code; }

    /**
     * Phương thức thiết lập hoặc thay đổi mã môn học.
     * Nhận chuỗi code đầu vào và gán cho thuộc tính code của đối tượng.
     * Tác giả: baodang96
     *
     * @param code mã môn học mới cần cập nhật
     * @author baodang96
     */
    public void setCode(String code) { this.code = code; }

    /**
     * Phương thức lấy tên môn học.
     * Trả về chuỗi tên môn học lưu trong thuộc tính name.
     * Tác giả: baodang96
     *
     * @return tên môn học
     * @author baodang96
     */
    public String getName() { return name; }

    /**
     * Phương thức thiết lập hoặc thay đổi tên môn học.
     * Nhận chuỗi name đầu vào và gán vào thuộc tính name của thực thể.
     * Tác giả: baodang96
     *
     * @param name tên môn học mới cần cập nhật
     * @author baodang96
     */
    public void setName(String name) { this.name = name; }

    /**
     * Phương thức lấy thông tin Khoa quản lý môn học này.
     * Trả về đối tượng Department đang liên kết với môn học.
     * Tác giả: baodang96
     *
     * @return đối tượng Khoa (Department) quản lý môn học
     * @author baodang96
     */
    public Department getDepartment() { return department; }

    /**
     * Phương thức cập nhật Khoa quản lý cho môn học.
     * Nhận đối tượng Department đầu vào và gán cho thuộc tính department của thực thể.
     * Tác giả: baodang96
     *
     * @param department đối tượng Khoa mới cần liên kết
     * @author baodang96
     */
    public void setDepartment(Department department) { this.department = department; }

    /**
     * Phương thức lấy số tín chỉ của môn học.
     * Kiểm tra nếu thuộc tính credits khác null thì trả về giá trị đó, ngược lại trả về giá trị mặc định là 3 tín chỉ.
     * Tác giả: baodang96
     *
     * @return số tín chỉ của môn học
     * @author baodang96
     */
    public Integer getCredits() { return credits != null ? credits : 3; }

    /**
     * Phương thức cập nhật số tín chỉ cho môn học.
     * Nhận giá trị số nguyên credits đầu vào và gán vào thuộc tính credits của thực thể.
     * Tác giả: baodang96
     *
     * @param credits số tín chỉ mới cần thiết lập
     * @author baodang96
     */
    public void setCredits(Integer credits) { this.credits = credits; }

    /**
     * Phương thức lấy trạng thái hoạt động của môn học.
     * Kiểm tra nếu thuộc tính status khác null thì trả về status, ngược lại trả về mặc định là true.
     * Tác giả: baodang96
     *
     * @return trạng thái hoạt động của môn học (true nếu đang mở, false nếu ngừng hoạt động)
     * @author baodang96
     */
    public Boolean getStatus() { return status != null ? status : true; }

    /**
     * Phương thức cập nhật trạng thái hoạt động của môn học.
     * Nhận giá trị Boolean status đầu vào và gán cho thuộc tính status của đối tượng.
     * Tác giả: baodang96
     *
     * @param status trạng thái hoạt động mới cần cập nhật
     * @author baodang96
     */
    public void setStatus(Boolean status) { this.status = status; }

    /**
     * Phương thức lấy thời điểm khởi tạo bản ghi môn học.
     * Trả về giá trị Instant lưu mốc thời gian tạo ban đầu.
     * Tác giả: baodang96
     *
     * @return thời điểm tạo môn học
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Phương thức thiết lập thời điểm khởi tạo bản ghi môn học.
     * Nhận giá trị Instant đầu vào và gán vào thuộc tính createdAt.
     * Tác giả: baodang96
     *
     * @param createdAt thời điểm tạo cần thiết lập
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Phương thức lấy thời điểm chỉnh sửa gần nhất của môn học.
     * Kiểm tra nếu thuộc tính updatedAt khác null thì trả về updatedAt, nếu chưa từng cập nhật thì trả về createdAt.
     * Tác giả: baodang96
     *
     * @return thời điểm cập nhật gần nhất hoặc thời điểm tạo ban đầu
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }

    /**
     * Phương thức thiết lập thời điểm chỉnh sửa gần nhất cho môn học.
     * Nhận giá trị Instant đầu vào và gán trực tiếp vào thuộc tính updatedAt.
     * Tác giả: baodang96
     *
     * @param updatedAt thời điểm cập nhật cần thiết lập
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
