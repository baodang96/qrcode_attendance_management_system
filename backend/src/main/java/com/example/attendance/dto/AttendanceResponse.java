package com.example.attendance.dto;

import java.time.Instant;

/**
 * DTO chứa dữ liệu phản hồi thông tin bản ghi điểm danh của sinh viên trong một phiên điểm danh.
 * Tác giả: baodang96
 * @author baodang96
 */
public class AttendanceResponse {
    // Biến lưu mã định danh duy nhất của bản ghi điểm danh
    private String id;
    // Biến lưu mã định danh của phiên điểm danh (session) mà bản ghi này thuộc về
    private String sessionId;
    // Biến lưu mã định danh tài khoản hoặc mã sinh viên thực hiện điểm danh
    private String studentId;
    // Biến lưu họ và tên của sinh viên thực hiện điểm danh
    private String studentName;
    // Biến lưu địa chỉ email của sinh viên thực hiện điểm danh
    private String studentEmail;
    // Biến lưu mốc thời gian thực tế sinh viên quét mã QR điểm danh
    private Instant scannedAt;
    // Biến lưu trạng thái xác thực điểm danh (ví dụ: VERIFIED, LATE, EXCUSED, ABSENT, DUPLICATE, REJECTED)
    private String verificationStatus;
    // Biến lưu ghi chú bổ sung cho bản ghi điểm danh (ví dụ: lý do đi trễ, vắng có phép hoặc điều chỉnh thủ công)
    private String note;
    // Biến lưu thông điệp thông báo kết quả trả về cho người dùng sau khi thực hiện điểm danh
    private String message;
    // Biến lưu tọa độ vĩ độ GPS của sinh viên tại thời điểm quét mã
    private Double latitude;
    // Biến lưu tọa độ kinh độ GPS của sinh viên tại thời điểm quét mã
    private Double longitude;
    // Biến lưu khoảng cách tính bằng mét từ vị trí sinh viên đến vị trí giảng viên tạo phiên điểm danh
    private Double distanceMeters;
    // Biến lưu mã định danh thiết bị mà sinh viên đã dùng để quét mã điểm danh
    private String deviceId;
    // Điểm nghi vấn gian lận AI (0.0 -> 1.0)
    private Double fraudScore;
    // Mức độ nghi vấn gian lận AI (NORMAL, SUSPICIOUS, HIGH_RISK)
    private String fraudLevel;
    // Danh sách lý do cảnh báo gian lận AI bằng tiếng Việt
    private java.util.List<String> fraudReasons;

    /**
     * Hàm khởi tạo mặc định không tham số phục vụ tạo đối tượng và tuần tự hóa JSON.
     * Tác giả: baodang96
     * @author baodang96
     */
    public AttendanceResponse() {}

    /**
     * Phương thức lấy mã định danh của bản ghi điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi id của bản ghi điểm danh.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getId() { return id; }

    /**
     * Phương thức thiết lập mã định danh cho bản ghi điểm danh.
     * Hoạt động: Nhận tham số id kiểu String và gán vào thuộc tính id của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setId(String id) { this.id = id; }

    /**
     * Phương thức lấy mã định danh phiên điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi sessionId của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getSessionId() { return sessionId; }

    /**
     * Phương thức thiết lập mã định danh phiên điểm danh.
     * Hoạt động: Nhận tham số sessionId kiểu String và gán vào thuộc tính sessionId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setSessionId(String sessionId) { this.sessionId = sessionId; }

    /**
     * Phương thức lấy mã định danh của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi studentId của đối tượng.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStudentId() { return studentId; }

    /**
     * Phương thức thiết lập mã định danh của sinh viên.
     * Hoạt động: Nhận tham số studentId kiểu String và gán vào thuộc tính studentId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudentId(String studentId) { this.studentId = studentId; }

    /**
     * Phương thức lấy họ và tên sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi họ tên lưu trong thuộc tính studentName.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStudentName() { return studentName; }

    /**
     * Phương thức thiết lập họ và tên sinh viên.
     * Hoạt động: Nhận tham số studentName kiểu String và gán vào thuộc tính studentName của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudentName(String studentName) { this.studentName = studentName; }

    /**
     * Phương thức lấy địa chỉ email của sinh viên.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi email lưu trong thuộc tính studentEmail.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getStudentEmail() { return studentEmail; }

    /**
     * Phương thức thiết lập địa chỉ email của sinh viên.
     * Hoạt động: Nhận tham số studentEmail kiểu String và gán vào thuộc tính studentEmail của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

    /**
     * Phương thức lấy thời điểm sinh viên quét mã điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về đối tượng Instant lưu trong thuộc tính scannedAt.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Instant getScannedAt() { return scannedAt; }

    /**
     * Phương thức thiết lập thời điểm sinh viên quét mã điểm danh.
     * Hoạt động: Nhận tham số scannedAt kiểu Instant và gán vào thuộc tính scannedAt của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setScannedAt(Instant scannedAt) { this.scannedAt = scannedAt; }

    /**
     * Phương thức lấy trạng thái xác thực của lần điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi trạng thái lưu trong thuộc tính verificationStatus.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getVerificationStatus() { return verificationStatus; }

    /**
     * Phương thức thiết lập trạng thái xác thực cho lần điểm danh.
     * Hoạt động: Nhận tham số verificationStatus kiểu String và gán vào thuộc tính verificationStatus của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }

    /**
     * Phương thức lấy nội dung ghi chú của bản ghi điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi ghi chú lưu trong thuộc tính note.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getNote() { return note; }

    /**
     * Phương thức thiết lập nội dung ghi chú cho bản ghi điểm danh.
     * Hoạt động: Nhận tham số note kiểu String và gán vào thuộc tính note của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setNote(String note) { this.note = note; }

    /**
     * Phương thức lấy thông điệp phản hồi của kết quả điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi thông báo lưu trong thuộc tính message.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getMessage() { return message; }

    /**
     * Phương thức thiết lập thông điệp phản hồi cho kết quả điểm danh.
     * Hoạt động: Nhận tham số message kiểu String và gán vào thuộc tính message của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setMessage(String message) { this.message = message; }

    /**
     * Phương thức lấy tọa độ vĩ độ GPS đã ghi nhận khi điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính latitude.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLatitude() { return latitude; }

    /**
     * Phương thức thiết lập tọa độ vĩ độ GPS cho bản ghi điểm danh.
     * Hoạt động: Nhận tham số latitude kiểu Double và gán vào thuộc tính latitude của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    /**
     * Phương thức lấy tọa độ kinh độ GPS đã ghi nhận khi điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính longitude.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getLongitude() { return longitude; }

    /**
     * Phương thức thiết lập tọa độ kinh độ GPS cho bản ghi điểm danh.
     * Hoạt động: Nhận tham số longitude kiểu Double và gán vào thuộc tính longitude của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    /**
     * Phương thức lấy khoảng cách tính bằng mét giữa vị trí quét mã của sinh viên và tâm điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về giá trị Double lưu trong thuộc tính distanceMeters.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Double getDistanceMeters() { return distanceMeters; }

    /**
     * Phương thức thiết lập khoảng cách tính bằng mét từ vị trí sinh viên đến tâm điểm danh.
     * Hoạt động: Nhận tham số distanceMeters kiểu Double và gán vào thuộc tính distanceMeters của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDistanceMeters(Double distanceMeters) { this.distanceMeters = distanceMeters; }

    /**
     * Phương thức lấy mã định danh thiết bị đã dùng để điểm danh.
     * Hoạt động: Không nhận tham số đầu vào, trả về chuỗi mã thiết bị lưu trong thuộc tính deviceId.
     * Tác giả: baodang96
     * @author baodang96
     */
    public String getDeviceId() { return deviceId; }

    /**
     * Phương thức thiết lập mã định danh thiết bị đã dùng để điểm danh.
     * Hoạt động: Nhận tham số deviceId kiểu String và gán vào thuộc tính deviceId của đối tượng, không trả về kết quả.
     * Tác giả: baodang96
     * @author baodang96
     */
    public void setDeviceId(String deviceId) { this.deviceId = deviceId; }

    public Double getFraudScore() { return fraudScore; }
    public void setFraudScore(Double fraudScore) { this.fraudScore = fraudScore; }

    public String getFraudLevel() { return fraudLevel; }
    public void setFraudLevel(String fraudLevel) { this.fraudLevel = fraudLevel; }

    public java.util.List<String> getFraudReasons() { return fraudReasons; }
    public void setFraudReasons(java.util.List<String> fraudReasons) { this.fraudReasons = fraudReasons; }
}
