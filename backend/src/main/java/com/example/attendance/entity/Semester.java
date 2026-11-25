package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.Instant;

/**
 * Thực thể đại diện cho bảng học kỳ (semesters) trong cơ sở dữ liệu,
 * dùng để quản lý tên học kỳ và mốc thời gian bắt đầu, kết thúc của từng học kỳ.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
@Entity
@Table(name = "semesters")
public class Semester {

    // Khóa chính định danh duy nhất cho mỗi học kỳ (tự động tăng trong cơ sở dữ liệu)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Tên học kỳ (bắt buộc nhập và không được trùng lặp, ví dụ: Học kỳ 1 năm học 2025-2026)
    @Column(nullable = false, unique = true)
    private String name;

    // Ngày bắt đầu chính thức của học kỳ
    @Column(name = "start_date")
    private LocalDate startDate;

    // Ngày kết thúc chính thức của học kỳ
    @Column(name = "end_date")
    private LocalDate endDate;

    // Thời điểm bản ghi học kỳ được khởi tạo trong hệ thống (không cho phép chỉnh sửa sau khi tạo)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho cơ chế ánh xạ thực thể của JPA/Hibernate.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    public Semester() {}

    /**
     * Hàm khởi tạo đầy đủ thông tin học kỳ bao gồm cả mã định danh ID, tên học kỳ, ngày bắt đầu và ngày kết thúc.
     * Nhận vào id, name, startDate, endDate và gán trực tiếp vào các thuộc tính tương ứng của đối tượng Semester.
     * Tác giả: baodang96
     *
     * @param id mã định danh của học kỳ
     * @param name tên học kỳ
     * @param startDate ngày bắt đầu học kỳ
     * @param endDate ngày kết thúc học kỳ
     * @author baodang96
     */
    public Semester(Long id, String name, LocalDate startDate, LocalDate endDate) {
        this.id = id;
        this.name = name;
        this.startDate = startDate;
        this.endDate = endDate;
    }

    /**
     * Hàm khởi tạo học kỳ mới chưa có ID (dùng khi thêm mới học kỳ vào cơ sở dữ liệu).
     * Nhận vào tên học kỳ, ngày bắt đầu, ngày kết thúc và gán vào các thuộc tính thành viên của đối tượng.
     * Tác giả: baodang96
     *
     * @param name tên học kỳ
     * @param startDate ngày bắt đầu học kỳ
     * @param endDate ngày kết thúc học kỳ
     * @author baodang96
     */
    public Semester(String name, LocalDate startDate, LocalDate endDate) {
        this.name = name;
        this.startDate = startDate;
        this.endDate = endDate;
    }

    /**
     * Phương thức callback của JPA tự động chạy trước khi lưu mới thực thể vào cơ sở dữ liệu.
     * Kiểm tra nếu thuộc tính createdAt chưa được gán giá trị thì tự động gán thời điểm hiện tại của hệ thống.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    /**
     * Phương thức lấy mã định danh (ID) của học kỳ.
     * Trả về giá trị thuộc tính id hiện tại của đối tượng.
     * Tác giả: baodang96
     *
     * @return mã định danh của học kỳ
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức cập nhật mã định danh (ID) cho học kỳ.
     * Nhận tham số id đầu vào và gán cho thuộc tính id của đối tượng.
     * Tác giả: baodang96
     *
     * @param id mã định danh mới cần thiết lập
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy tên học kỳ.
     * Trả về chuỗi tên học kỳ đang lưu trong thuộc tính name.
     * Tác giả: baodang96
     *
     * @return tên của học kỳ
     * @author baodang96
     */
    public String getName() { return name; }

    /**
     * Phương thức thiết lập hoặc thay đổi tên học kỳ.
     * Nhận tham số name đầu vào và gán vào thuộc tính name của thực thể.
     * Tác giả: baodang96
     *
     * @param name tên học kỳ mới cần cập nhật
     * @author baodang96
     */
    public void setName(String name) { this.name = name; }

    /**
     * Phương thức lấy ngày bắt đầu của học kỳ.
     * Trả về đối tượng LocalDate biểu diễn ngày bắt đầu học kỳ.
     * Tác giả: baodang96
     *
     * @return ngày bắt đầu học kỳ
     * @author baodang96
     */
    public LocalDate getStartDate() { return startDate; }

    /**
     * Phương thức cập nhật ngày bắt đầu cho học kỳ.
     * Nhận tham số startDate đầu vào và gán cho thuộc tính startDate của thực thể.
     * Tác giả: baodang96
     *
     * @param startDate ngày bắt đầu học kỳ cần thiết lập
     * @author baodang96
     */
    public void setStartDate(LocalDate startDate) { this.startDate = startDate; }

    /**
     * Phương thức lấy ngày kết thúc của học kỳ.
     * Trả về đối tượng LocalDate biểu diễn ngày kết thúc học kỳ.
     * Tác giả: baodang96
     *
     * @return ngày kết thúc học kỳ
     * @author baodang96
     */
    public LocalDate getEndDate() { return endDate; }

    /**
     * Phương thức cập nhật ngày kết thúc cho học kỳ.
     * Nhận tham số endDate đầu vào và gán cho thuộc tính endDate của thực thể.
     * Tác giả: baodang96
     *
     * @param endDate ngày kết thúc học kỳ cần thiết lập
     * @author baodang96
     */
    public void setEndDate(LocalDate endDate) { this.endDate = endDate; }

    /**
     * Phương thức lấy thời điểm tạo bản ghi học kỳ.
     * Trả về giá trị Instant lưu mốc thời gian khởi tạo thực thể.
     * Tác giả: baodang96
     *
     * @return thời điểm tạo bản ghi học kỳ
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Phương thức thiết lập thời điểm tạo bản ghi học kỳ.
     * Nhận tham số createdAt đầu vào và cập nhật vào thuộc tính createdAt của đối tượng.
     * Tác giả: baodang96
     *
     * @param createdAt thời điểm tạo bản ghi cần thiết lập
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Phương thức kiểm tra xem học kỳ này có đang diễn ra ở thời điểm hiện tại hay không (không lưu thành cột trong DB).
     * Lấy ngày hiện tại của hệ thống, kiểm tra nếu cả startDate và endDate đều khác null thì đối chiếu xem ngày hiện tại
     * có nằm trong đoạn từ startDate đến endDate (bao gồm cả hai ngày biên) hay không; trả về true nếu thỏa mãn, ngược lại trả về false.
     * Tác giả: baodang96
     *
     * @return true nếu ngày hiện tại nằm trong khoảng thời gian của học kỳ, false nếu ngoài khoảng hoặc thiếu thông tin ngày
     * @author baodang96
     */
    @Transient
    public Boolean isCurrent() {
        // Biến cục bộ lưu trữ ngày hiện tại của hệ thống để đối chiếu với khoảng thời gian bắt đầu và kết thúc học kỳ
        LocalDate today = LocalDate.now();
        if (startDate != null && endDate != null) {
            return !today.isBefore(startDate) && !today.isAfter(endDate);
        }
        return false;
    }
}
