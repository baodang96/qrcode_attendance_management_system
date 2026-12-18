package com.example.attendance.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.time.Instant;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.Map;

/**
 * Bộ xử lý ngoại lệ tập trung toàn cục (@RestControllerAdvice) cho toàn bộ các REST Controller trong hệ thống.
 * Chuyển đổi các ngoại lệ nghiệp vụ, bảo mật, kiểm tra dữ liệu và lỗi hệ thống thành phản hồi JSON thống nhất kèm mã HTTP phù hợp.
 *
 * @author baodang96
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    // Đối tượng ghi log dùng để lưu vết các lỗi ràng buộc dữ liệu hoặc các ngoại lệ hệ thống chưa được xử lý riêng
    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    /**
     * Bắt và xử lý ngoại lệ ResourceNotFoundException khi không tìm thấy tài nguyên yêu cầu trong cơ sở dữ liệu.
     * Chuyển thông điệp lỗi từ ngoại lệ sang phản hồi chuẩn mang mã trạng thái HTTP 404 (Not Found).
     *
     * @param ex Ngoại lệ ResourceNotFoundException phát sinh từ tầng Service/Controller
     * @return Đối tượng ResponseEntity chứa cấu trúc JSON thông báo lỗi với mã HTTP 404
     * @author baodang96
     */
    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<Map<String, Object>> handleNotFound(ResourceNotFoundException ex) {
        return buildResponse(HttpStatus.NOT_FOUND, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ DuplicateAttendanceException khi sinh viên thực hiện quét mã điểm danh trùng lặp trong cùng buổi học.
     * Đóng gói thông báo lỗi từ ngoại lệ và trả về phản hồi HTTP 409 (Conflict).
     *
     * @param ex Ngoại lệ DuplicateAttendanceException phát sinh khi phát hiện bản ghi điểm danh đã tồn tại
     * @return Đối tượng ResponseEntity chứa cấu trúc JSON thông báo lỗi trùng lặp với mã HTTP 409
     * @author baodang96
     */
    @ExceptionHandler(DuplicateAttendanceException.class)
    public ResponseEntity<Map<String, Object>> handleDuplicate(DuplicateAttendanceException ex) {
        return buildResponse(HttpStatus.CONFLICT, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ SessionExpiredException khi phiên điểm danh hoặc mã QR đã hết thời gian hiệu lực hoặc đã đóng.
     * Trả về thông báo lỗi chi tiết cùng mã trạng thái HTTP 400 (Bad Request).
     *
     * @param ex Ngoại lệ SessionExpiredException phát sinh khi kiểm tra hiệu lực phiên điểm danh thất bại
     * @return Đối tượng ResponseEntity chứa cấu trúc JSON thông báo lỗi với mã HTTP 400
     * @author baodang96
     */
    @ExceptionHandler(SessionExpiredException.class)
    public ResponseEntity<Map<String, Object>> handleExpired(SessionExpiredException ex) {
        return buildResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ BadCredentialsException của Spring Security khi người dùng nhập sai email hoặc mật khẩu đăng nhập.
     * Trả về thông báo lỗi xác thực tiêu chuẩn kèm mã trạng thái HTTP 401 (Unauthorized).
     *
     * @param ex Ngoại lệ BadCredentialsException ném ra từ AuthenticationManager khi thông tin đăng nhập sai
     * @return Đối tượng ResponseEntity chứa JSON thông báo sai thông tin đăng nhập với mã HTTP 401
     * @author baodang96
     */
    @ExceptionHandler(BadCredentialsException.class)
    public ResponseEntity<Map<String, Object>> handleBadCredentials(BadCredentialsException ex) {
        return buildResponse(HttpStatus.UNAUTHORIZED, "Invalid email or password");
    }

    @ExceptionHandler(org.springframework.security.authentication.CredentialsExpiredException.class)
    public ResponseEntity<Map<String, Object>> handleCredentialsExpired(
            org.springframework.security.authentication.CredentialsExpiredException ex) {
        return buildResponse(HttpStatus.UNAUTHORIZED, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ DisabledException khi tài khoản người dùng đã bị khóa hoặc vô hiệu hóa nhưng cố gắng đăng nhập/thao tác.
     * Trả về thông điệp lỗi của ngoại lệ kèm mã trạng thái HTTP 403 (Forbidden).
     *
     * @param ex Ngoại lệ DisabledException phát sinh khi tài khoản có trạng thái kích hoạt là false
     * @return Đối tượng ResponseEntity chứa JSON thông báo từ chối truy cập với mã HTTP 403
     * @author baodang96
     */
    @ExceptionHandler(org.springframework.security.authentication.DisabledException.class)
    public ResponseEntity<Map<String, Object>> handleDisabled(org.springframework.security.authentication.DisabledException ex) {
        return buildResponse(HttpStatus.FORBIDDEN, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ AccessDeniedException khi người dùng đã đăng nhập nhưng không đủ quyền truy cập tài nguyên/API.
     * Trả về thông điệp từ chối quyền hạn kèm mã trạng thái HTTP 403 (Forbidden).
     *
     * @param ex Ngoại lệ AccessDeniedException ném ra bởi cơ chế phân quyền của Spring Security
     * @return Đối tượng ResponseEntity chứa JSON thông báo không đủ quyền với mã HTTP 403
     * @author baodang96
     */
    @ExceptionHandler(org.springframework.security.access.AccessDeniedException.class)
    public ResponseEntity<Map<String, Object>> handleAccessDenied(org.springframework.security.access.AccessDeniedException ex) {
        return buildResponse(HttpStatus.FORBIDDEN, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ IllegalArgumentException khi tham số đầu vào truyền lên không thỏa mãn điều kiện kiểm tra nghiệp vụ.
     * Đóng gói nội dung thông báo lỗi và trả về mã trạng thái HTTP 400 (Bad Request).
     *
     * @param ex Ngoại lệ IllegalArgumentException phát sinh khi dữ liệu đầu vào không hợp lệ
     * @return Đối tượng ResponseEntity chứa JSON thông báo tham số sai với mã HTTP 400
     * @author baodang96
     */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalArgument(IllegalArgumentException ex) {
        return buildResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ IllegalStateException khi thao tác được gọi ở trạng thái nghiệp vụ không cho phép (ví dụ học kỳ đã khóa).
     * Trả về nội dung cảnh báo từ ngoại lệ cùng mã trạng thái HTTP 400 (Bad Request).
     *
     * @param ex Ngoại lệ IllegalStateException phát sinh khi trạng thái đối tượng không hợp lệ để thực hiện hành động
     * @return Đối tượng ResponseEntity chứa JSON thông báo lỗi trạng thái với mã HTTP 400
     * @author baodang96
     */
    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Map<String, Object>> handleIllegalState(IllegalStateException ex) {
        return buildResponse(HttpStatus.BAD_REQUEST, ex.getMessage());
    }

    /**
     * Bắt và xử lý ngoại lệ BulkClassValidationException khi tạo hàng loạt lớp học phần có dữ liệu chưa hợp lệ.
     * Trả về HTTP 400 kèm danh sách lỗi theo chỉ số hàng (rowErrors) để giao diện đánh dấu đúng dòng cần sửa.
     */
    @ExceptionHandler(BulkClassValidationException.class)
    public ResponseEntity<Map<String, Object>> handleBulkClassValidation(BulkClassValidationException ex) {
        Map<String, Object> body = buildBody(HttpStatus.BAD_REQUEST, ex.getMessage());
        body.put("rowErrors", ex.getRowErrors());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    /**
     * Bắt và xử lý các lỗi chuyển đổi định dạng ngày tháng (DateTimeParseException) hoặc kiểu số (NumberFormatException).
     * Trả về câu thông báo tiếng Việt thân thiện hướng dẫn đúng chuẩn định dạng ngày YYYY-MM-DD với mã HTTP 400 (Bad Request).
     *
     * @param ex Ngoại lệ RuntimeException thuộc nhóm lỗi phân tích cú pháp ngày tháng hoặc chữ số
     * @return Đối tượng ResponseEntity chứa JSON thông báo sai định dạng dữ liệu với mã HTTP 400
     * @author baodang96
     */
    @ExceptionHandler({DateTimeParseException.class, NumberFormatException.class})
    public ResponseEntity<Map<String, Object>> handleParseError(RuntimeException ex) {
        return buildResponse(HttpStatus.BAD_REQUEST, "Định dạng ngày tháng hoặc số liệu không hợp lệ (ngày cần đúng chuẩn YYYY-MM-DD).");
    }

    /**
     * Bắt và xử lý ngoại lệ DataIntegrityViolationException khi thao tác lưu/xóa vi phạm ràng buộc toàn vẹn hoặc khóa duy nhất trong CSDL.
     * Ghi log cảnh báo nguyên nhân gốc cụ thể từ cơ sở dữ liệu và trả về phản hồi tiếng Việt dễ hiểu kèm mã HTTP 409 (Conflict).
     *
     * @param ex Ngoại lệ DataIntegrityViolationException phát sinh từ tầng Spring Data / Hibernate
     * @return Đối tượng ResponseEntity chứa JSON thông báo xung đột ràng buộc dữ liệu với mã HTTP 409
     * @author baodang96
     */
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, Object>> handleDataIntegrity(DataIntegrityViolationException ex) {
        log.warn("Data integrity violation: {}", ex.getMostSpecificCause().getMessage());
        return buildResponse(HttpStatus.CONFLICT, "Dữ liệu bị trùng lặp hoặc xung đột ràng buộc (ví dụ buổi học này đã được tạo mã QR).");
    }

    /**
     * Bắt và xử lý ngoại lệ MethodArgumentNotValidException khi dữ liệu DTO đầu vào vi phạm các ràng buộc Jakarta Validation (@Valid).
     * Duyệt qua toàn bộ danh sách lỗi từng trường (FieldError) để gom cặp tên trường - thông báo lỗi vào bản đồ chi tiết,
     * sau đó đóng gói vào JSON phản hồi chứa timestamp, status 400, error "Validation failed" và trường details.
     *
     * @param ex Ngoại lệ MethodArgumentNotValidException chứa kết quả kiểm tra BindingResult thất bại
     * @return Đối tượng ResponseEntity chứa chi tiết lỗi của từng trường dữ liệu với mã HTTP 400
     * @author baodang96
     */
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        // Bản đồ lưu trữ tên từng trường dữ liệu không hợp lệ kèm thông báo lỗi kiểm tra tương ứng
        Map<String, String> errors = new HashMap<>();
        // Biến error đại diện cho từng lỗi trường dữ liệu trích xuất từ kết quả kiểm tra BindingResult
        for (FieldError error : ex.getBindingResult().getFieldErrors()) {
            errors.put(error.getField(), error.getDefaultMessage());
        }
        // Bản đồ cấu trúc thân phản hồi JSON trả về cho client khi kiểm tra tính hợp lệ thất bại
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("status", HttpStatus.BAD_REQUEST.value());
        body.put("error", "Validation failed");
        body.put("details", errors);
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(body);
    }

    /**
     * Chốt chặn cuối cùng bắt mọi ngoại lệ không lường trước (Exception) chưa được xử lý bởi các hàm chuyên biệt ở trên.
     * Ghi log lỗi mức ERROR kèm toàn bộ stack trace để phục vụ gỡ lỗi trên máy chủ và trả về thông báo chung an toàn với mã HTTP 500.
     *
     * @param ex Ngoại lệ tổng quát chưa được bắt riêng trong quá trình xử lý request
     * @return Đối tượng ResponseEntity chứa JSON thông báo lỗi hệ thống với mã HTTP 500 (Internal Server Error)
     * @author baodang96
     */
    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleMaxUploadSize(MaxUploadSizeExceededException ex) {
        return buildResponse(
                HttpStatus.PAYLOAD_TOO_LARGE,
                "Dung lượng tệp vượt quá giới hạn cho phép (Ảnh tối đa 5 MB, PDF tối đa 10 MB, tối đa 5 tệp/tin nhắn).");
    }

    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<Map<String, Object>> handleMissingRequestPart(MissingServletRequestPartException ex) {
        return buildResponse(
                HttpStatus.BAD_REQUEST,
                "Thiếu dữ liệu tệp đính kèm bắt buộc (" + ex.getRequestPartName() + ").");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, Object>> handleGeneral(Exception ex) {
        log.error("Unhandled exception", ex);
        return buildResponse(HttpStatus.INTERNAL_SERVER_ERROR, "Đã xảy ra lỗi hệ thống, vui lòng thử lại sau.");
    }

    /**
     * Phương thức phụ trợ dùng chung để tạo đối tượng phản hồi lỗi JSON theo cấu trúc đồng nhất toàn hệ thống.
     * Tạo một Map gồm 4 trường tiêu chuẩn: timestamp (thời điểm hiện tại dạng ISO-8601), status (mã số HTTP),
     * error (cụm từ mô tả chuẩn của mã HTTP) và message (nội dung chi tiết lỗi), rồi bọc trong ResponseEntity.
     *
     * @param status  Mã trạng thái HTTP cần trả về cho client
     * @param message Thông điệp mô tả lỗi chi tiết hiển thị cho phía gọi API
     * @return Đối tượng ResponseEntity mang mã trạng thái status và phần thân JSON đã định dạng
     * @author baodang96
     */
    private Map<String, Object> buildBody(HttpStatus status, String message) {
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", Instant.now().toString());
        body.put("status", status.value());
        body.put("error", status.getReasonPhrase());
        body.put("message", message);
        return body;
    }

    private ResponseEntity<Map<String, Object>> buildResponse(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(buildBody(status, message));
    }
}
