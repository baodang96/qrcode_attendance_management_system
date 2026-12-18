package com.example.attendance.dto;

/**
 * DTO chứa thông tin phản hồi trả về cho client sau khi người dùng đăng nhập thành công,
 * bao gồm chuỗi JWT access token và các thông tin hồ sơ cơ bản của người dùng.
 * Tác giả: baodang96
 */
public class LoginResponse {
    // Chuỗi JWT access token dùng để xác thực các yêu cầu API tiếp theo của người dùng
    private String accessToken;
    // Chuỗi Refresh Token dùng để gia hạn Access Token khi hết hạn (mặc định 7 ngày)
    private String refreshToken;
    // Mã định danh duy nhất của người dùng trong hệ thống
    private String userId;
    // Họ và tên hiển thị của người dùng
    private String name;
    // Địa chỉ email đăng nhập của người dùng
    private String email;
    // Vai trò phân quyền của người dùng trong hệ thống (ví dụ: ADMIN, LECTURER, STUDENT)
    private String role;
    // Giới tính của người dùng (ví dụ: Nam, Nữ)
    private String gender;

    /**
     * Khởi tạo đối tượng LoginResponse mặc định không tham số (phục vụ serialize/deserialize JSON).
     * Tác giả: baodang96
     */
    public LoginResponse() {}

    /**
     * Khởi tạo đối tượng LoginResponse với các thông tin đăng nhập cơ bản và gán giới tính mặc định là "Nam".
     * Nhận đầu vào gồm accessToken, userId, name, email, role; gán trực tiếp vào các thuộc tính tương ứng
     * và đặt giá trị mặc định cho gender là "Nam".
     * Tác giả: baodang96
     */
    public LoginResponse(String accessToken, String userId, String name, String email, String role) {
        this.accessToken = accessToken;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.role = role;
        this.gender = "Nam";
    }

    /**
     * Khởi tạo đối tượng LoginResponse đầy đủ thông tin cơ bản kèm giới tính.
     * Nhận đầu vào gồm accessToken, userId, name, email, role, gender; gán vào các thuộc tính của đối tượng,
     * nếu tham số gender bị null thì tự động gán giá trị mặc định là "Nam".
     * Tác giả: baodang96
     */
    public LoginResponse(String accessToken, String userId, String name, String email, String role, String gender) {
        this.accessToken = accessToken;
        this.userId = userId;
        this.name = name;
        this.email = email;
        this.role = role;
        this.gender = gender != null ? gender : "Nam";
    }

    // Số điện thoại liên hệ của người dùng
    private String phone;
    // Ngày tháng năm sinh của người dùng (dạng chuỗi)
    private String dob;
    // Mã định danh lớp sinh hoạt / nhóm lớp chính của sinh viên
    private String classGroupId;
    // Tên lớp sinh hoạt / nhóm lớp chính của sinh viên
    private String classGroupName;
    // Mã định danh khoa hoặc phòng ban trực thuộc của người dùng
    private String departmentId;
    // Mã viết tắt khoa hoặc phòng ban trực thuộc của người dùng (ví dụ: CNTT)
    private String departmentCode;
    // Tên khoa hoặc phòng ban trực thuộc của người dùng
    private String departmentName;
    // Mã số sinh viên (MSSV) dùng để hiển thị và tra cứu học vụ
    private String studentCode;
    // Trạng thái hoạt động của tài khoản người dùng (mặc định là true - đang hoạt động)
    private Boolean status = true;

    /**
     * Lấy chuỗi JWT access token của phiên đăng nhập hiện tại.
     * Không nhận tham số đầu vào, trả về chuỗi accessToken.
     * Tác giả: baodang96
     */
    public String getAccessToken() { return accessToken; }

    /**
     * Cập nhật chuỗi JWT access token cho đối tượng phản hồi đăng nhập.
     * Nhận tham số đầu vào accessToken và gán cho thuộc tính accessToken của đối tượng.
     * Tác giả: baodang96
     */
    public void setAccessToken(String accessToken) { this.accessToken = accessToken; }

    /**
     * Lấy mã định danh duy nhất của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi userId.
     * Tác giả: baodang96
     */
    public String getUserId() { return userId; }

    /**
     * Thiết lập mã định danh duy nhất cho người dùng.
     * Nhận tham số đầu vào userId và gán cho thuộc tính userId của đối tượng.
     * Tác giả: baodang96
     */
    public void setUserId(String userId) { this.userId = userId; }

    /**
     * Lấy họ và tên của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi name.
     * Tác giả: baodang96
     */
    public String getName() { return name; }

    /**
     * Cập nhật họ và tên hiển thị của người dùng.
     * Nhận tham số đầu vào name và gán cho thuộc tính name của đối tượng.
     * Tác giả: baodang96
     */
    public void setName(String name) { this.name = name; }

    /**
     * Lấy địa chỉ email của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi email.
     * Tác giả: baodang96
     */
    public String getEmail() { return email; }

    /**
     * Cập nhật địa chỉ email của người dùng.
     * Nhận tham số đầu vào email và gán cho thuộc tính email của đối tượng.
     * Tác giả: baodang96
     */
    public void setEmail(String email) { this.email = email; }

    /**
     * Lấy vai trò phân quyền của người dùng trong hệ thống.
     * Không nhận tham số đầu vào, trả về chuỗi role.
     * Tác giả: baodang96
     */
    public String getRole() { return role; }

    /**
     * Thiết lập vai trò phân quyền cho người dùng.
     * Nhận tham số đầu vào role và gán cho thuộc tính role của đối tượng.
     * Tác giả: baodang96
     */
    public void setRole(String role) { this.role = role; }

    /**
     * Lấy thông tin giới tính của người dùng.
     * Không nhận tham số đầu vào; kiểm tra nếu thuộc tính gender khác null thì trả về gender, ngược lại trả về mặc định "Nam".
     * Tác giả: baodang96
     */
    public String getGender() { return gender != null ? gender : "Nam"; }

    /**
     * Cập nhật thông tin giới tính cho người dùng.
     * Nhận tham số đầu vào gender và gán cho thuộc tính gender của đối tượng.
     * Tác giả: baodang96
     */
    public void setGender(String gender) { this.gender = gender; }

    /**
     * Lấy số điện thoại liên hệ của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi phone.
     * Tác giả: baodang96
     */
    public String getPhone() { return phone; }

    /**
     * Cập nhật số điện thoại liên hệ cho người dùng.
     * Nhận tham số đầu vào phone và gán cho thuộc tính phone của đối tượng.
     * Tác giả: baodang96
     */
    public void setPhone(String phone) { this.phone = phone; }

    /**
     * Lấy ngày tháng năm sinh của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi dob.
     * Tác giả: baodang96
     */
    public String getDob() { return dob; }

    /**
     * Cập nhật ngày tháng năm sinh cho người dùng.
     * Nhận tham số đầu vào dob và gán cho thuộc tính dob của đối tượng.
     * Tác giả: baodang96
     */
    public void setDob(String dob) { this.dob = dob; }

    /**
     * Lấy mã định danh của lớp sinh hoạt / nhóm lớp mà người dùng trực thuộc.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupId.
     * Tác giả: baodang96
     */
    public String getClassGroupId() { return classGroupId; }

    /**
     * Thiết lập mã định danh lớp sinh hoạt / nhóm lớp cho người dùng.
     * Nhận tham số đầu vào classGroupId và gán cho thuộc tính classGroupId của đối tượng.
     * Tác giả: baodang96
     */
    public void setClassGroupId(String classGroupId) { this.classGroupId = classGroupId; }

    /**
     * Lấy tên lớp sinh hoạt / nhóm lớp của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupName.
     * Tác giả: baodang96
     */
    public String getClassGroupName() { return classGroupName; }

    /**
     * Cập nhật tên lớp sinh hoạt / nhóm lớp cho người dùng.
     * Nhận tham số đầu vào classGroupName và gán cho thuộc tính classGroupName của đối tượng.
     * Tác giả: baodang96
     */
    public void setClassGroupName(String classGroupName) { this.classGroupName = classGroupName; }

    public String getDepartmentId() { return departmentId; }

    public void setDepartmentId(String departmentId) { this.departmentId = departmentId; }

    public String getDepartmentCode() { return departmentCode; }

    public void setDepartmentCode(String departmentCode) { this.departmentCode = departmentCode; }

    /**
     * Lấy tên khoa hoặc đơn vị quản lý của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi departmentName.
     * Tác giả: baodang96
     */
    public String getDepartmentName() { return departmentName; }

    /**
     * Cập nhật tên khoa hoặc đơn vị quản lý cho người dùng.
     * Nhận tham số đầu vào departmentName và gán cho thuộc tính departmentName của đối tượng.
     * Tác giả: baodang96
     */
    public void setDepartmentName(String departmentName) { this.departmentName = departmentName; }

    /**
     * Lấy mã số sinh viên (MSSV) của người dùng.
     * Không nhận tham số đầu vào, trả về chuỗi studentCode.
     * Tác giả: baodang96
     */
    public String getStudentCode() { return studentCode; }

    /**
     * Cập nhật mã số sinh viên (MSSV) cho người dùng.
     * Nhận tham số đầu vào studentCode và gán cho thuộc tính studentCode của đối tượng.
     * Tác giả: baodang96
     */
    public void setStudentCode(String studentCode) { this.studentCode = studentCode; }

    /**
     * Lấy trạng thái kích hoạt của tài khoản người dùng.
     * Không nhận tham số đầu vào, trả về giá trị Boolean status (true nếu đang hoạt động, false nếu bị khóa).
     * Tác giả: baodang96
     */
    public Boolean getStatus() { return status; }

    /**
     * Cập nhật trạng thái kích hoạt cho tài khoản người dùng.
     * Nhận tham số đầu vào status kiểu Boolean và gán cho thuộc tính status của đối tượng.
     * Tác giả: baodang96
     */
    public void setStatus(Boolean status) { this.status = status; }

    public String getRefreshToken() { return refreshToken; }

    public void setRefreshToken(String refreshToken) { this.refreshToken = refreshToken; }
}
