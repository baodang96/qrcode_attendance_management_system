package com.example.attendance.exception;

/**
 * Ngoại lệ tùy chỉnh biểu thị lỗi không tìm thấy tài nguyên yêu cầu trong cơ sở dữ liệu (ví dụ: không tìm thấy người dùng, môn học, buổi học).
 * Khi được ném ra sẽ được GlobalExceptionHandler chuyển thành phản hồi HTTP 404 (Not Found).
 *
 * @author baodang96
 */
public class ResourceNotFoundException extends RuntimeException {

    /**
     * Khởi tạo ngoại lệ ResourceNotFoundException với thông điệp mô tả chi tiết tài nguyên không tồn tại.
     * Chuyển chuỗi thông báo lỗi lên hàm khởi tạo của lớp cha RuntimeException.
     *
     * @param message Thông báo chi tiết nêu rõ loại tài nguyên hoặc mã định danh không tìm thấy
     * @author baodang96
     */
    public ResourceNotFoundException(String message) {
        super(message);
    }
}
