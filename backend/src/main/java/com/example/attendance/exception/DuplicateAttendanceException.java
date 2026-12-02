package com.example.attendance.exception;

/**
 * Ngoại lệ tùy chỉnh biểu thị lỗi sinh viên thực hiện điểm danh trùng lặp nhiều lần trong cùng một phiên buổi học.
 * Khi được ném ra sẽ được GlobalExceptionHandler bắt và chuyển thành phản hồi HTTP 409 (Conflict).
 *
 * @author baodang96
 */
public class DuplicateAttendanceException extends RuntimeException {

    /**
     * Khởi tạo ngoại lệ DuplicateAttendanceException kèm thông điệp mô tả chi tiết lỗi điểm danh trùng lặp.
     * Truyền chuỗi thông báo lỗi lên hàm khởi tạo của lớp cha RuntimeException.
     *
     * @param message Nội dung thông báo chi tiết khi sinh viên đã điểm danh trước đó trong buổi học
     * @author baodang96
     */
    public DuplicateAttendanceException(String message) {
        super(message);
    }
}
