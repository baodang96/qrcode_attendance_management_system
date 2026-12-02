package com.example.attendance.exception;

/**
 * Ngoại lệ tùy chỉnh biểu thị lỗi phiên điểm danh hoặc mã QR đã hết thời hạn hiệu lực hoặc đã kết thúc.
 * Khi được ném ra sẽ được GlobalExceptionHandler bắt và trả về mã trạng thái HTTP 400 (Bad Request).
 *
 * @author baodang96
 */
public class SessionExpiredException extends RuntimeException {

    /**
     * Khởi tạo ngoại lệ SessionExpiredException kèm thông điệp giải thích lý do phiên điểm danh không còn hiệu lực.
     * Truyền thông điệp lỗi lên lớp cha RuntimeException để lưu trữ và truy xuất khi trả phản hồi API.
     *
     * @param message Nội dung thông báo lỗi khi phiên điểm danh hoặc mã QR đã hết hạn
     * @author baodang96
     */
    public SessionExpiredException(String message) {
        super(message);
    }
}
