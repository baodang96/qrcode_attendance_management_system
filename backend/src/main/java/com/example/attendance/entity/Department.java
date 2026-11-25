package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Thực thể biểu diễn Khoa đào tạo (Department) trong trường đại học.
 * Lưu trữ mã khoa, tên khoa và trạng thái hoạt động để quản lý môn học, giảng viên, sinh viên thuộc khoa.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "departments")
public class Department {

    // Khóa chính định danh duy nhất của khoa (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Mã định danh duy nhất viết tắt của khoa (không được để trống và không trùng lặp, ví dụ: CNTT, DTVT, QTKD)
    @Column(nullable = false, unique = true)
    private String code; // Mã khoa, vd: CNTT, DTVT, QTKD

    // Tên đầy đủ chính thức của khoa (ví dụ: Khoa Công Nghệ Thông Tin)
    @Column(nullable = false)
    private String name; // Tên khoa, vd: Khoa Công Nghệ Thông Tin

    // Trạng thái hoạt động của khoa trong hệ thống (mặc định là true - đang hoạt động)
    @Column(name = "status", nullable = false)
    private Boolean status = true;

    // Thời điểm bản ghi khoa được tạo lần đầu trong hệ thống (không cho phép sửa đổi)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm thông tin khoa được cập nhật gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Constructor mặc định không tham số phục vụ cho JPA/Hibernate khi ánh xạ thực thể từ CSDL.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Department() {}

    /**
     * Constructor khởi tạo đối tượng Khoa kèm theo ID, mã khoa và tên khoa.
     * Gán trực tiếp id, code, name vào các thuộc tính thành viên và mặc định bật status = true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Mã định danh ID của khoa
     * @param code Mã viết tắt của khoa
     * @param name Tên đầy đủ của khoa
     */
    public Department(Long id, String code, String name) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.status = true;
    }

    /**
     * Constructor khởi tạo đối tượng Khoa mới từ mã khoa và tên khoa (chưa có ID).
     * Gán code, name cho thực thể và thiết lập trạng thái mặc định status = true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param code Mã viết tắt của khoa
     * @param name Tên đầy đủ của khoa
     */
    public Department(String code, String name) {
        this.code = code;
        this.name = name;
        this.status = true;
    }

    /**
     * Hàm callback JPA tự động thực thi trước khi lưu mới bản ghi khoa vào CSDL.
     * Kiểm tra và gán thời điểm hiện tại (Instant.now()) cho createdAt, updatedAt nếu đang null,
     * đồng thời đảm bảo status mặc định là true nếu chưa được gán.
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
     * Hàm callback JPA tự động thực thi trước khi cập nhật thông tin bản ghi khoa trong CSDL.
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
     * Lấy mã định danh duy nhất (ID) của khoa.
     * Không nhận tham số, trả về giá trị thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của khoa kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho khoa.
     * Nhận vào giá trị id kiểu Long và gán vào thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy mã viết tắt của khoa.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính code.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi mã khoa
     */
    public String getCode() { return code; }

    /**
     * Thiết lập mã viết tắt cho khoa.
     * Nhận vào chuỗi code và gán cho thuộc tính code.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param code Chuỗi mã khoa cần thiết lập
     */
    public void setCode(String code) { this.code = code; }

    /**
     * Lấy tên đầy đủ của khoa.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính name.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Tên đầy đủ của khoa
     */
    public String getName() { return name; }

    /**
     * Thiết lập tên đầy đủ cho khoa.
     * Nhận vào chuỗi name và gán cho thuộc tính name.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param name Tên khoa cần thiết lập
     */
    public void setName(String name) { this.name = name; }

    /**
     * Lấy trạng thái hoạt động hiện tại của khoa.
     * Nếu thuộc tính status khác null thì trả về status, ngược lại trả về mặc định true.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Trạng thái hoạt động của khoa kiểu Boolean
     */
    public Boolean getStatus() { return status != null ? status : true; }

    /**
     * Thiết lập trạng thái hoạt động cho khoa.
     * Nhận vào giá trị Boolean và gán cho thuộc tính status.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param status Trạng thái hoạt động cần thiết lập
     */
    public void setStatus(Boolean status) { this.status = status; }

    /**
     * Lấy thời điểm khởi tạo bản ghi khoa.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm tạo kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm khởi tạo bản ghi khoa.
     * Nhận vào đối tượng Instant và gán vào thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm tạo cần gán
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy thời điểm cập nhật gần nhất của bản ghi khoa.
     * Nếu updatedAt khác null thì trả về updatedAt, ngược lại trả về thời điểm khởi tạo createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm cập nhật gần nhất kiểu Instant
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }

    /**
     * Thiết lập thời điểm cập nhật gần nhất cho bản ghi khoa.
     * Nhận vào đối tượng Instant và gán vào thuộc tính updatedAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param updatedAt Thời điểm cập nhật cần gán
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
