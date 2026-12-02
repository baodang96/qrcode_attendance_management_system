package com.example.attendance.dto;

/**
 * DTO chứa thông tin hồ sơ của một dòng dữ liệu sinh viên khi nhập hàng loạt (import từ Excel/CSV),
 * phục vụ việc tạo tài khoản sinh viên mới hoặc ghi danh sinh viên vào lớp học phần.
 * Tác giả: baodang96
 */
public class StudentImportDto {
    // Mã số sinh viên (MSSV) đọc từ tệp nhập liệu
    private String studentId;
    // Họ và tên đầy đủ của sinh viên
    private String name;
    // Địa chỉ email học vụ hoặc cá nhân của sinh viên
    private String email;
    // Giới tính của sinh viên (ví dụ: Nam, Nữ)
    private String gender;
    // Số điện thoại liên hệ của sinh viên
    private String phone;
    // Ngày tháng năm sinh của sinh viên (dạng chuỗi đọc từ tệp import)
    private String dob;
    // Tên lớp sinh hoạt hoặc nhóm lớp mà sinh viên trực thuộc
    private String classGroupName;

    /**
     * Khởi tạo đối tượng StudentImportDto mặc định không tham số.
     * Tác giả: baodang96
     */
    public StudentImportDto() {}

    /**
     * Khởi tạo đối tượng StudentImportDto với 4 thông tin cơ bản và đặt giới tính mặc định là "Nam".
     * Nhận đầu vào gồm studentId, name, email, classGroupName; gán vào các thuộc tính tương ứng
     * và tự động gán giá trị "Nam" cho thuộc tính gender.
     * Tác giả: baodang96
     */
    public StudentImportDto(String studentId, String name, String email, String classGroupName) {
        this.studentId = studentId;
        this.name = name;
        this.email = email;
        this.classGroupName = classGroupName;
        this.gender = "Nam";
    }

    /**
     * Khởi tạo đối tượng StudentImportDto với 5 thông tin bao gồm cả giới tính.
     * Nhận đầu vào gồm studentId, name, email, gender, classGroupName và gán trực tiếp vào các thuộc tính tương ứng.
     * Tác giả: baodang96
     */
    public StudentImportDto(String studentId, String name, String email, String gender, String classGroupName) {
        this.studentId = studentId;
        this.name = name;
        this.email = email;
        this.gender = gender;
        this.classGroupName = classGroupName;
    }

    /**
     * Khởi tạo đối tượng StudentImportDto với đầy đủ tất cả các trường thông tin cá nhân và lớp học.
     * Nhận đầu vào gồm studentId, name, email, gender, phone, dob, classGroupName và gán vào toàn bộ thuộc tính của đối tượng.
     * Tác giả: baodang96
     */
    public StudentImportDto(String studentId, String name, String email, String gender, String phone, String dob, String classGroupName) {
        this.studentId = studentId;
        this.name = name;
        this.email = email;
        this.gender = gender;
        this.phone = phone;
        this.dob = dob;
        this.classGroupName = classGroupName;
    }

    /**
     * Lấy mã số sinh viên (MSSV) từ dữ liệu import.
     * Không nhận tham số đầu vào, trả về chuỗi studentId.
     * Tác giả: baodang96
     */
    public String getStudentId() {
        return studentId;
    }

    /**
     * Thiết lập mã số sinh viên (MSSV) cho dữ liệu import.
     * Nhận tham số đầu vào studentId và gán cho thuộc tính studentId.
     * Tác giả: baodang96
     */
    public void setStudentId(String studentId) {
        this.studentId = studentId;
    }

    /**
     * Lấy họ và tên của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi name.
     * Tác giả: baodang96
     */
    public String getName() {
        return name;
    }

    /**
     * Cập nhật họ và tên cho sinh viên.
     * Nhận tham số đầu vào name và gán cho thuộc tính name.
     * Tác giả: baodang96
     */
    public void setName(String name) {
        this.name = name;
    }

    /**
     * Lấy địa chỉ email của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi email.
     * Tác giả: baodang96
     */
    public String getEmail() {
        return email;
    }

    /**
     * Cập nhật địa chỉ email cho sinh viên.
     * Nhận tham số đầu vào email và gán cho thuộc tính email.
     * Tác giả: baodang96
     */
    public void setEmail(String email) {
        this.email = email;
    }

    /**
     * Lấy thông tin giới tính của sinh viên.
     * Không nhận tham số đầu vào; kiểm tra nếu thuộc tính gender khác null thì trả về gender, ngược lại trả về mặc định "Nam".
     * Tác giả: baodang96
     */
    public String getGender() {
        return gender != null ? gender : "Nam";
    }

    /**
     * Cập nhật thông tin giới tính cho sinh viên.
     * Nhận tham số đầu vào gender và gán cho thuộc tính gender.
     * Tác giả: baodang96
     */
    public void setGender(String gender) {
        this.gender = gender;
    }

    /**
     * Lấy số điện thoại liên hệ của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi phone.
     * Tác giả: baodang96
     */
    public String getPhone() {
        return phone;
    }

    /**
     * Cập nhật số điện thoại liên hệ cho sinh viên.
     * Nhận tham số đầu vào phone và gán cho thuộc tính phone.
     * Tác giả: baodang96
     */
    public void setPhone(String phone) {
        this.phone = phone;
    }

    /**
     * Lấy ngày tháng năm sinh của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi dob.
     * Tác giả: baodang96
     */
    public String getDob() {
        return dob;
    }

    /**
     * Cập nhật ngày tháng năm sinh cho sinh viên.
     * Nhận tham số đầu vào dob và gán cho thuộc tính dob.
     * Tác giả: baodang96
     */
    public void setDob(String dob) {
        this.dob = dob;
    }

    /**
     * Lấy tên lớp sinh hoạt / nhóm lớp của sinh viên.
     * Không nhận tham số đầu vào, trả về chuỗi classGroupName.
     * Tác giả: baodang96
     */
    public String getClassGroupName() {
        return classGroupName;
    }

    /**
     * Cập nhật tên lớp sinh hoạt / nhóm lớp cho sinh viên.
     * Nhận tham số đầu vào classGroupName và gán cho thuộc tính classGroupName.
     * Tác giả: baodang96
     */
    public void setClassGroupName(String classGroupName) {
        this.classGroupName = classGroupName;
    }
}
