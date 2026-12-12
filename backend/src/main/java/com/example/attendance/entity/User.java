package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Thực thể đại diện cho bảng người dùng (users) trong hệ thống điểm danh QR Code,
 * lưu trữ thông tin tài khoản, hồ sơ cá nhân, vai trò phân quyền (Admin/Giảng viên/Sinh viên) và lớp danh nghĩa.
 * Tác giả: baodang96
 *
 * @author baodang96
 */
@Entity
@Table(name = "users")
public class User {

    // Khóa chính định danh duy nhất của người dùng trong cơ sở dữ liệu (tự động tăng)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Mã số sinh viên (hoặc mã định danh học vụ riêng của người dùng nếu là sinh viên)
    @Column(name = "student_code")
    private String studentCode;

    // Họ và tên đầy đủ của người dùng hiển thị trên hệ thống
    @Column(nullable = false)
    private String name;

    // Địa chỉ email đăng nhập duy nhất của người dùng (bắt buộc nhập và không được trùng lặp)
    @Column(nullable = false, unique = true)
    private String email;

    // Chuỗi mật khẩu đã được mã hóa băm (hash) dùng để xác thực đăng nhập an toàn
    @Column(nullable = false)
    private String passwordHash;

    // Vai trò phân quyền của người dùng trong hệ thống (ADMIN, LECTURER hoặc STUDENT), lưu dưới dạng chuỗi
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    // Giới tính của người dùng (mặc định khởi tạo là "Nam")
    @Column(name = "gender")
    private String gender = "Nam";

    // Số điện thoại liên hệ của người dùng
    @Column(name = "phone")
    private String phone;

    // Ngày tháng năm sinh của người dùng
    @Column(name = "dob")
    private LocalDate dob;

    // Trạng thái hoạt động của tài khoản người dùng (true: đang hoạt động, false: bị khóa/vô hiệu hóa)
    @Column(name = "status", nullable = false)
    private Boolean status = true;

    // Đối tượng lớp sinh hoạt danh nghĩa (ClassGroup) mà sinh viên trực thuộc (nạp EAGER)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "class_group_id")
    private ClassGroup classGroup; // Lớp danh nghĩa của sinh viên

    // Đối tượng khoa/viện trực thuộc (Department) của người dùng (áp dụng cho cả sinh viên, giảng viên, quản trị viên)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department;

    // Thời điểm tài khoản người dùng được tạo lần đầu trong hệ thống (không cho phép sửa đổi)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // Thời điểm thông tin hồ sơ người dùng được cập nhật gần nhất
    @Column(name = "updated_at")
    private Instant updatedAt;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cho cơ chế ánh xạ thực thể của JPA/Hibernate.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    public User() {}

    /**
     * Hàm khởi tạo người dùng với đầy đủ mã ID, họ tên, email, mật khẩu băm và vai trò.
     * Gán các tham số đầu vào cho thuộc tính tương ứng, đồng thời thiết lập mặc định giới tính là "Nam" và trạng thái status là true.
     * Tác giả: baodang96
     *
     * @param id mã định danh người dùng
     * @param name họ và tên người dùng
     * @param email địa chỉ email đăng nhập
     * @param passwordHash chuỗi mật khẩu đã băm
     * @param role vai trò phân quyền của người dùng
     * @author baodang96
     */
    public User(Long id, String name, String email, String passwordHash, Role role) {
        this.id = id;
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.gender = "Nam";
        this.status = true;
    }

    /**
     * Hàm khởi tạo người dùng mới chưa có ID với các thông tin cơ bản: họ tên, email, mật khẩu băm và vai trò.
     * Gán các tham số đầu vào vào thuộc tính thành viên, đồng thời đặt giá trị mặc định gender là "Nam" và status là true.
     * Tác giả: baodang96
     *
     * @param name họ và tên người dùng
     * @param email địa chỉ email đăng nhập
     * @param passwordHash chuỗi mật khẩu đã băm
     * @param role vai trò phân quyền của người dùng
     * @author baodang96
     */
    public User(String name, String email, String passwordHash, Role role) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.gender = "Nam";
        this.status = true;
    }

    /**
     * Hàm khởi tạo người dùng mới bao gồm thêm thông tin giới tính.
     * Gán họ tên, email, mật khẩu băm, vai trò; kiểm tra nếu tham số gender khác null thì sử dụng, ngược lại đặt mặc định "Nam",
     * và thiết lập trạng thái tài khoản status bằng true.
     * Tác giả: baodang96
     *
     * @param name họ và tên người dùng
     * @param email địa chỉ email đăng nhập
     * @param passwordHash chuỗi mật khẩu đã băm
     * @param role vai trò phân quyền của người dùng
     * @param gender giới tính của người dùng
     * @author baodang96
     */
    public User(String name, String email, String passwordHash, Role role, String gender) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.gender = gender != null ? gender : "Nam";
        this.status = true;
    }

    /**
     * Hàm khởi tạo người dùng mới với đầy đủ thông tin cá nhân: họ tên, email, mật khẩu băm, vai trò, giới tính, số điện thoại và ngày sinh.
     * Gán toàn bộ thông tin đầu vào cho đối tượng, chuẩn hóa gender về "Nam" nếu tham số truyền vào bị null và bật cờ status là true.
     * Tác giả: baodang96
     *
     * @param name họ và tên người dùng
     * @param email địa chỉ email đăng nhập
     * @param passwordHash chuỗi mật khẩu đã băm
     * @param role vai trò phân quyền của người dùng
     * @param gender giới tính của người dùng
     * @param phone số điện thoại liên hệ
     * @param dob ngày tháng năm sinh
     * @author baodang96
     */
    public User(String name, String email, String passwordHash, Role role, String gender, String phone, LocalDate dob) {
        this.name = name;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.gender = gender != null ? gender : "Nam";
        this.phone = phone;
        this.dob = dob;
        this.status = true;
    }

    /**
     * Phương thức callback của JPA tự động thực thi trước khi lưu mới thực thể User vào cơ sở dữ liệu.
     * Tự động khởi tạo createdAt và updatedAt bằng thời gian hiện tại nếu đang null,
     * đồng thời đảm bảo gender nhận giá trị mặc định "Nam" và status nhận giá trị mặc định true nếu chưa được thiết lập.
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
        if (this.gender == null) {
            this.gender = "Nam";
        }
        if (this.status == null) {
            this.status = true;
        }
    }

    /**
     * Phương thức callback của JPA tự động thực thi trước khi cập nhật thông tin User trong cơ sở dữ liệu.
     * Cập nhật thuộc tính updatedAt thành mốc thời gian hiện tại của hệ thống.
     * Tác giả: baodang96
     *
     * @author baodang96
     */
    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    // Getters and setters

    /**
     * Phương thức lấy mã định danh (ID) của người dùng.
     * Trả về giá trị thuộc tính id hiện tại.
     * Tác giả: baodang96
     *
     * @return mã định danh người dùng
     * @author baodang96
     */
    public Long getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh (ID) cho người dùng.
     * Nhận tham số id đầu vào và gán cho thuộc tính id của thực thể.
     * Tác giả: baodang96
     *
     * @param id mã định danh mới cần thiết lập
     * @author baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Phương thức lấy họ và tên của người dùng.
     * Trả về chuỗi họ tên đang lưu trong thuộc tính name.
     * Tác giả: baodang96
     *
     * @return họ và tên người dùng
     * @author baodang96
     */
    public String getName() { return name; }

    /**
     * Phương thức cập nhật họ và tên cho người dùng.
     * Nhận chuỗi name đầu vào và gán vào thuộc tính name của đối tượng.
     * Tác giả: baodang96
     *
     * @param name họ và tên mới cần cập nhật
     * @author baodang96
     */
    public void setName(String name) { this.name = name; }

    /**
     * Phương thức lấy địa chỉ email đăng nhập của người dùng.
     * Trả về chuỗi email lưu trong thuộc tính email.
     * Tác giả: baodang96
     *
     * @return địa chỉ email của người dùng
     * @author baodang96
     */
    public String getEmail() { return email; }

    /**
     * Phương thức cập nhật địa chỉ email đăng nhập cho người dùng.
     * Nhận chuỗi email đầu vào và gán cho thuộc tính email của thực thể.
     * Tác giả: baodang96
     *
     * @param email địa chỉ email mới cần cập nhật
     * @author baodang96
     */
    public void setEmail(String email) { this.email = email; }

    /**
     * Phương thức lấy chuỗi mật khẩu đã mã hóa băm của người dùng.
     * Trả về giá trị thuộc tính passwordHash phục vụ kiểm tra xác thực.
     * Tác giả: baodang96
     *
     * @return chuỗi mật khẩu băm
     * @author baodang96
     */
    public String getPasswordHash() { return passwordHash; }

    /**
     * Phương thức cập nhật chuỗi mật khẩu đã mã hóa băm cho người dùng.
     * Nhận chuỗi passwordHash đầu vào và gán vào thuộc tính passwordHash của đối tượng.
     * Tác giả: baodang96
     *
     * @param passwordHash chuỗi mật khẩu băm mới cần lưu
     * @author baodang96
     */
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    /**
     * Phương thức lấy vai trò phân quyền của người dùng trong hệ thống.
     * Trả về giá trị enum Role (ADMIN, LECTURER hoặc STUDENT).
     * Tác giả: baodang96
     *
     * @return vai trò của người dùng
     * @author baodang96
     */
    public Role getRole() { return role; }

    /**
     * Phương thức thiết lập hoặc thay đổi vai trò phân quyền cho người dùng.
     * Nhận giá trị enum Role đầu vào và gán cho thuộc tính role của thực thể.
     * Tác giả: baodang96
     *
     * @param role vai trò mới cần thiết lập
     * @author baodang96
     */
    public void setRole(Role role) { this.role = role; }

    /**
     * Phương thức lấy giới tính của người dùng.
     * Kiểm tra nếu thuộc tính gender khác null thì trả về giá trị đó, ngược lại trả về giá trị mặc định là "Nam".
     * Tác giả: baodang96
     *
     * @return chuỗi giới tính của người dùng
     * @author baodang96
     */
    public String getGender() { return gender != null ? gender : "Nam"; }

    /**
     * Phương thức cập nhật giới tính cho người dùng.
     * Nhận chuỗi gender đầu vào và gán vào thuộc tính gender của thực thể.
     * Tác giả: baodang96
     *
     * @param gender giới tính mới cần cập nhật
     * @author baodang96
     */
    public void setGender(String gender) { this.gender = gender; }

    /**
     * Phương thức lấy số điện thoại liên hệ của người dùng.
     * Trả về chuỗi số điện thoại lưu trong thuộc tính phone.
     * Tác giả: baodang96
     *
     * @return số điện thoại người dùng
     * @author baodang96
     */
    public String getPhone() { return phone; }

    /**
     * Phương thức cập nhật số điện thoại liên hệ cho người dùng.
     * Nhận chuỗi phone đầu vào và gán cho thuộc tính phone của đối tượng.
     * Tác giả: baodang96
     *
     * @param phone số điện thoại mới cần thiết lập
     * @author baodang96
     */
    public void setPhone(String phone) { this.phone = phone; }

    /**
     * Phương thức lấy ngày tháng năm sinh của người dùng.
     * Trả về đối tượng LocalDate lưu trong thuộc tính dob.
     * Tác giả: baodang96
     *
     * @return ngày sinh của người dùng
     * @author baodang96
     */
    public LocalDate getDob() { return dob; }

    /**
     * Phương thức cập nhật ngày tháng năm sinh cho người dùng.
     * Nhận đối tượng LocalDate đầu vào và gán vào thuộc tính dob của thực thể.
     * Tác giả: baodang96
     *
     * @param dob ngày sinh mới cần cập nhật
     * @author baodang96
     */
    public void setDob(LocalDate dob) { this.dob = dob; }

    /**
     * Phương thức lấy trạng thái hoạt động của tài khoản người dùng.
     * Kiểm tra nếu thuộc tính status khác null thì trả về status, ngược lại trả về mặc định là true.
     * Tác giả: baodang96
     *
     * @return true nếu tài khoản đang hoạt động, false nếu đã bị vô hiệu hóa
     * @author baodang96
     */
    public Boolean getStatus() { return status != null ? status : true; }

    /**
     * Phương thức cập nhật trạng thái hoạt động cho tài khoản người dùng.
     * Nhận giá trị Boolean status đầu vào và gán cho thuộc tính status của thực thể.
     * Tác giả: baodang96
     *
     * @param status trạng thái hoạt động mới cần thiết lập
     * @author baodang96
     */
    public void setStatus(Boolean status) { this.status = status; }

    /**
     * Phương thức lấy thông tin lớp danh nghĩa (lớp sinh hoạt) của sinh viên.
     * Trả về đối tượng ClassGroup đang liên kết với người dùng.
     * Tác giả: baodang96
     *
     * @return đối tượng lớp danh nghĩa (ClassGroup)
     * @author baodang96
     */
    public ClassGroup getClassGroup() { return classGroup; }

    /**
     * Phương thức cập nhật lớp danh nghĩa (lớp sinh hoạt) cho sinh viên.
     * Nhận đối tượng ClassGroup đầu vào và gán vào thuộc tính classGroup của thực thể.
     * Tác giả: baodang96
     *
     * @param classGroup đối tượng lớp danh nghĩa cần liên kết
     * @author baodang96
     */
    public void setClassGroup(ClassGroup classGroup) { this.classGroup = classGroup; }

    /**
     * Phương thức lấy thông tin khoa/viện trực thuộc của người dùng.
     *
     * @return đối tượng khoa/viện (Department)
     */
    public Department getDepartment() { return department; }

    /**
     * Phương thức cập nhật khoa/viện trực thuộc cho người dùng.
     *
     * @param department đối tượng khoa/viện cần liên kết
     */
    public void setDepartment(Department department) { this.department = department; }

    /**
     * Phương thức lấy thời điểm tạo tài khoản người dùng.
     * Trả về giá trị Instant lưu mốc thời gian khởi tạo bản ghi.
     * Tác giả: baodang96
     *
     * @return thời điểm tạo tài khoản
     * @author baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Phương thức thiết lập thời điểm tạo tài khoản người dùng.
     * Nhận giá trị Instant đầu vào và gán cho thuộc tính createdAt.
     * Tác giả: baodang96
     *
     * @param createdAt thời điểm tạo cần thiết lập
     * @author baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Phương thức lấy thời điểm cập nhật hồ sơ người dùng gần nhất.
     * Kiểm tra nếu thuộc tính updatedAt khác null thì trả về updatedAt, nếu chưa có thì trả về thời điểm tạo createdAt.
     * Tác giả: baodang96
     *
     * @return thời điểm cập nhật gần nhất hoặc thời điểm tạo ban đầu
     * @author baodang96
     */
    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }

    /**
     * Phương thức thiết lập thời điểm cập nhật hồ sơ người dùng gần nhất.
     * Nhận giá trị Instant đầu vào và gán vào thuộc tính updatedAt.
     * Tác giả: baodang96
     *
     * @param updatedAt thời điểm cập nhật cần thiết lập
     * @author baodang96
     */
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    /**
     * Phương thức lấy mã số sinh viên với cơ chế suy diễn dự phòng tự động.
     * Bước 1: Nếu thuộc tính studentCode đã có dữ liệu (khác null và không rỗng) thì trả về trực tiếp studentCode.
     * Bước 2: Nếu chưa có studentCode nhưng email hợp lệ chứa ký tự "@", tách lấy phần tiền tố đứng trước "@" của email làm mã.
     * Bước 3: Nếu cả hai bước trên không có, chuyển đổi ID người dùng sang chuỗi để trả về (hoặc trả về null nếu chưa có ID).
     * Tác giả: baodang96
     *
     * @return chuỗi mã số sinh viên hoặc mã định danh thay thế
     * @author baodang96
     */
    public String getStudentCode() {
        if (studentCode != null && !studentCode.isBlank()) {
            return studentCode;
        }
        if (email != null && email.contains("@")) {
            return email.split("@")[0];
        }
        return id != null ? id.toString() : null;
    }

    /**
     * Phương thức cập nhật mã số sinh viên cho người dùng.
     * Nhận chuỗi studentCode đầu vào và gán trực tiếp vào thuộc tính studentCode của thực thể.
     * Tác giả: baodang96
     *
     * @param studentCode mã số sinh viên cần thiết lập
     * @author baodang96
     */
    public void setStudentCode(String studentCode) {
        this.studentCode = studentCode;
    }
}
