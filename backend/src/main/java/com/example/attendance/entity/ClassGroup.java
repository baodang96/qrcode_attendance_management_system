package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Lớp danh nghĩa (Administrative / Homeroom Class).
 * Ví dụ: DHKTPM17A, DHCNTT16B...
 * Mỗi sinh viên thuộc 1 lớp danh nghĩa duy nhất (thông qua User.classGroup).
 * Không còn quan hệ trực tiếp với Course (học phần).
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "class_groups")
public class ClassGroup {

    // Khóa chính định danh duy nhất của lớp danh nghĩa, tự động tăng trong cơ sở dữ liệu
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Mã/tên lớp danh nghĩa duy nhất trong toàn hệ thống (ví dụ: DHKTPM17A, DHCNTT16B)
    @Column(nullable = false, unique = true)
    private String name; // Tên lớp danh nghĩa (DHKTPM17A, DHCNTT16B,...)

    // Khoa quản lý trực tiếp lớp danh nghĩa này
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department; // Khoa trực thuộc của lớp danh nghĩa

    // Trạng thái hoạt động của lớp danh nghĩa (true: đang hoạt động, false: ngừng hoạt động)
    @Column(name = "status", nullable = false)
    private Boolean status = true;

    // Thời điểm bản ghi lớp danh nghĩa được tạo lần đầu (không cho phép sửa đổi)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm thông tin lớp danh nghĩa được cập nhật gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho JPA/Hibernate.
     * Không nhận tham số đầu vào và tạo một thực thể ClassGroup rỗng với trạng thái mặc định.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassGroup() {}

    /**
     * Hàm khởi tạo đầy đủ thông tin lớp danh nghĩa gồm id, tên lớp và khoa trực thuộc.
     * Nhận vào id, chuỗi tên lớp name và đối tượng Department; gán các thuộc tính tương ứng
     * và đặt mặc định trạng thái hoạt động status là true.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassGroup(Long id, String name, Department department) {
        this.id = id;
        this.name = name;
        this.department = department;
        this.status = true;
    }

    /**
     * Hàm khởi tạo lớp danh nghĩa chỉ với tên lớp.
     * Nhận vào chuỗi name, gán tên lớp cho thuộc tính name và kích hoạt trạng thái status = true.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassGroup(String name) {
        this.name = name;
        this.status = true;
    }

    /**
     * Hàm khởi tạo lớp danh nghĩa mới với tên lớp và khoa quản lý trực thuộc.
     * Nhận vào chuỗi name và đối tượng Department, gán cho các thuộc tính thành viên và đặt status = true.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public ClassGroup(String name, Department department) {
        this.name = name;
        this.department = department;
        this.status = true;
    }

    /**
     * Phương thức callback của JPA tự động chạy trước khi thêm mới (persist) bản ghi vào cơ sở dữ liệu.
     * Đảm bảo các trường createdAt, updatedAt được gán thời gian hiện tại và status mặc định là true nếu đang null.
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
    }

    /**
     * Phương thức callback của JPA tự động chạy trước khi cập nhật (update) bản ghi trong cơ sở dữ liệu.
     * Cập nhật thuộc tính updatedAt thành mốc thời gian hiện tại của hệ thống.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    /**
     * Lấy mã định danh khóa chính (id) của lớp danh nghĩa.
     * Không nhận tham số đầu vào, trả về giá trị Long là id của lớp danh nghĩa.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh khóa chính (id) cho lớp danh nghĩa.
     * Nhận vào tham số id kiểu Long và gán vào thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy tên của lớp danh nghĩa.
     * Không nhận tham số đầu vào, trả về chuỗi String chứa tên lớp (ví dụ: DHKTPM17A).
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getName() { return name; }

    /**
     * Thiết lập tên cho lớp danh nghĩa.
     * Nhận vào chuỗi name và cập nhật vào thuộc tính name của đối tượng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setName(String name) { this.name = name; }

    /**
     * Lấy thông tin khoa quản lý trực thuộc của lớp danh nghĩa.
     * Không nhận tham số đầu vào, trả về đối tượng Department tương ứng.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Department getDepartment() { return department; }

    /**
     * Thiết lập khoa quản lý trực thuộc cho lớp danh nghĩa.
     * Nhận vào đối tượng Department và gán cho thuộc tính department.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDepartment(Department department) { this.department = department; }

    /**
     * Lấy trạng thái hoạt động hiện tại của lớp danh nghĩa.
     * Không nhận tham số đầu vào; trả về giá trị status nếu khác null, ngược lại mặc định trả về true.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Boolean getStatus() { return status != null ? status : true; }

    /**
     * Thiết lập trạng thái hoạt động cho lớp danh nghĩa.
     * Nhận vào giá trị Boolean status và cập nhật thuộc tính status.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStatus(Boolean status) { this.status = status; }

    /**
     * Lấy thời điểm khởi tạo bản ghi lớp danh nghĩa.
     * Không nhận tham số đầu vào, trả về đối tượng Instant biểu thị mốc thời gian tạo.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm khởi tạo cho lớp danh nghĩa.
     * Nhận vào mốc thời gian createdAt kiểu Instant và gán vào thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của bản ghi lớp danh nghĩa.
     * Không nhận tham số đầu vào; nếu updatedAt khác null thì trả về updatedAt, ngược lại trả về createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho bản ghi lớp danh nghĩa.
     * Nhận vào mốc thời gian updatedAt kiểu Instant và cập nhật thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
