package com.example.attendance.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

/**
 * DTO nhận thông tin tài khoản (email và mật khẩu) khi người dùng gửi yêu cầu đăng nhập vào hệ thống.
 * Tác giả: baodang96
 * @author baodang96
 */
public class LoginRequest {

    // Biến lưu địa chỉ email đăng nhập của người dùng (bắt buộc không được để trống và phải đúng định dạng email)
    @NotBlank(message = "Email is required")
    @Email(message = "Invalid email format")
    private String email;

    // Biến lưu mật khẩu đăng nhập của người dùng để đối chiếu xác thực (bắt buộc không được để trống)
    @NotBlank(message = "Password is required")
    private String password;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ cơ chế ánh xạ dữ liệu JSON của Spring/Jackson.
     * Tác giả: baodang96
     * @author baodang96
     */
    public LoginRequest() {}

    /**
     * Hàm khởi tạo đầy đủ tham số nhận vào địa chỉ email và mật khẩu đăng nhập.
     * Hoạt động: Nhận hai tham số chuỗi email và password, sau đó gán trực tiếp vào hai thuộc tính tương ứng của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public LoginRequest(String email, String password) {
        this.email = email;
        this.password = password;
    }

    /**
     * Phương thức lấy địa chỉ email đăng nhập của người dùng.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi email lưu trong thuộc tính email.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getEmail() { return email; }

    /**
     * Phương thức thiết lập địa chỉ email đăng nhập cho đối tượng yêu cầu.
     * Hoạt động: Nhận tham số email kiểu String và gán vào thuộc tính email của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setEmail(String email) { this.email = email; }

    /**
     * Phương thức lấy mật khẩu đăng nhập của người dùng.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mật khẩu lưu trong thuộc tính password.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getPassword() { return password; }

    /**
     * Phương thức thiết lập mật khẩu đăng nhập cho đối tượng yêu cầu.
     * Hoạt động: Nhận tham số password kiểu String và gán vào thuộc tính password của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setPassword(String password) { this.password = password; }
}
