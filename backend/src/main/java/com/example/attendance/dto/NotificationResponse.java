package com.example.attendance.dto;

import com.example.attendance.entity.NotificationLog;
import java.time.Instant;

/**
 * DTO chứa thông tin phản hồi của một thông báo gửi tới người dùng,
 * bao gồm dữ liệu gốc từ NotificationLog và các nhãn phân loại mức độ ưu tiên hiển thị trên giao diện.
 * Tác giả: baodang96
 */
public class NotificationResponse {
    // Mã định danh duy nhất của bản ghi thông báo
    private Long id;
    // Loại thông báo (ví dụ: SYSTEM, ATTENDANCE, WARNING, MESSAGE)
    private String type;
    // Tiêu đề ngắn gọn của thông báo
    private String title;
    // Nội dung chi tiết của thông báo hiển thị cho người nhận
    private String body;
    // Chuỗi JSON lưu trữ dữ liệu ngữ cảnh bổ sung của thông báo (như senderName, senderRole, sessionId)
    private String dataJson;
    // Cờ đánh dấu người dùng đã đọc thông báo hay chưa (true: đã đọc, false: chưa đọc)
    private Boolean isRead;
    // Thời điểm thông báo được tạo trong hệ thống
    private Instant createdAt;

    // Nhãn hiển thị nguồn gửi thông báo trên giao diện (ví dụ: "Hệ thống", tên giảng viên hoặc "Giảng viên")
    private String tag;
    // Phân loại nhóm nhãn nguồn gửi thông báo ("SYSTEM" cho hệ thống/admin hoặc "USER" cho giảng viên/người dùng)
    private String tagType; // "SYSTEM" | "USER"
    // Độ ưu tiên hiển thị của thông báo (1: SYSTEM - cao nhất, 2: USER - thông báo từ giảng viên)
    private Integer priority; // 1: SYSTEM (highest), 2: USER (lecturer)

    /**
     * Khởi tạo đối tượng NotificationResponse mặc định không tham số.
     * Tác giả: baodang96
     */
    public NotificationResponse() {}

    /**
     * Khởi tạo đối tượng NotificationResponse từ thực thể NotificationLog và tự động phân tích nhãn nguồn gửi.
     * Nhận tham số đầu vào log kiểu NotificationLog, sao chép các trường cơ bản (id, type, title, body, dataJson, isRead, createdAt);
     * sau đó kiểm tra nếu thông báo thuộc loại SYSTEM hoặc gửi từ vai trò ADMIN thì gán nhãn "Hệ thống" (tagType = "SYSTEM", priority = 1),
     * ngược lại trích xuất tên người gửi (senderName) từ chuỗi JSON dataJson (hoặc dùng mặc định "Giảng viên") và gán tagType = "USER", priority = 2.
     * Tác giả: baodang96
     */
    public NotificationResponse(NotificationLog log) {
        this.id = log.getId();
        this.type = log.getType();
        this.title = log.getTitle();
        this.body = log.getBody();
        this.dataJson = log.getDataJson();
        this.isRead = log.getIsRead();
        this.createdAt = log.getCreatedAt();

        // Check if from ADMIN/SYSTEM
        // Biến cờ kiểm tra xem thông báo có phải được phát từ hệ thống hoặc quản trị viên (ADMIN) hay không
        boolean isAdmin = "SYSTEM".equalsIgnoreCase(this.type) ||
                (log.getDataJson() != null && log.getDataJson().contains("\"senderRole\":\"ADMIN\""));

        if (isAdmin) {
            this.tag = "Hệ thống";
            this.tagType = "SYSTEM";
            this.priority = 1;
        } else {
            // Check senderName in dataJson for lecturer
            if (log.getDataJson() != null && log.getDataJson().contains("\"senderName\":")) {
                try {
                    // Vị trí chỉ mục bắt đầu của giá trị chuỗi senderName bên trong chuỗi JSON dataJson
                    int start = log.getDataJson().indexOf("\"senderName\":\"") + 14;
                    // Vị trí chỉ mục dấu ngoặc kép kết thúc giá trị chuỗi senderName bên trong dataJson
                    int end = log.getDataJson().indexOf("\"", start);
                    if (start > 13 && end > start) {
                        this.tag = log.getDataJson().substring(start, end);
                    }
                } catch (Exception ignored) {}
            }

            if (this.tag == null || this.tag.isBlank()) {
                this.tag = "Giảng viên";
            }
            this.tagType = "USER";
            this.priority = 2;
        }
    }

    /**
     * Lấy mã định danh của thông báo.
     * Không nhận tham số đầu vào, trả về giá trị Long id.
     * Tác giả: baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh cho thông báo.
     * Nhận tham số đầu vào id kiểu Long và gán cho thuộc tính id.
     * Tác giả: baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy mã phân loại của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi type.
     * Tác giả: baodang96
     */
    public String getType() { return type; }

    /**
     * Cập nhật mã phân loại cho thông báo.
     * Nhận tham số đầu vào type và gán cho thuộc tính type.
     * Tác giả: baodang96
     */
    public void setType(String type) { this.type = type; }

    /**
     * Lấy tiêu đề của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi title.
     * Tác giả: baodang96
     */
    public String getTitle() { return title; }

    /**
     * Cập nhật tiêu đề cho thông báo.
     * Nhận tham số đầu vào title và gán cho thuộc tính title.
     * Tác giả: baodang96
     */
    public void setTitle(String title) { this.title = title; }

    /**
     * Lấy nội dung chi tiết của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi body.
     * Tác giả: baodang96
     */
    public String getBody() { return body; }

    /**
     * Cập nhật nội dung chi tiết cho thông báo.
     * Nhận tham số đầu vào body và gán cho thuộc tính body.
     * Tác giả: baodang96
     */
    public void setBody(String body) { this.body = body; }

    /**
     * Lấy chuỗi JSON chứa dữ liệu đính kèm của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi dataJson.
     * Tác giả: baodang96
     */
    public String getDataJson() { return dataJson; }

    /**
     * Cập nhật chuỗi JSON chứa dữ liệu đính kèm cho thông báo.
     * Nhận tham số đầu vào dataJson và gán cho thuộc tính dataJson.
     * Tác giả: baodang96
     */
    public void setDataJson(String dataJson) { this.dataJson = dataJson; }

    /**
     * Lấy trạng thái đã đọc của thông báo.
     * Không nhận tham số đầu vào, trả về giá trị Boolean isRead.
     * Tác giả: baodang96
     */
    public Boolean getIsRead() { return isRead; }

    /**
     * Cập nhật trạng thái đã đọc cho thông báo.
     * Nhận tham số đầu vào isRead kiểu Boolean và gán cho thuộc tính isRead.
     * Tác giả: baodang96
     */
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    /**
     * Lấy thời điểm khởi tạo của thông báo.
     * Không nhận tham số đầu vào, trả về đối tượng Instant createdAt.
     * Tác giả: baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm khởi tạo cho thông báo.
     * Nhận tham số đầu vào createdAt kiểu Instant và gán cho thuộc tính createdAt.
     * Tác giả: baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    /**
     * Lấy nhãn hiển thị nguồn gửi của thông báo.
     * Không nhận tham số đầu vào, trả về chuỗi tag.
     * Tác giả: baodang96
     */
    public String getTag() { return tag; }

    /**
     * Cập nhật nhãn hiển thị nguồn gửi cho thông báo.
     * Nhận tham số đầu vào tag và gán cho thuộc tính tag.
     * Tác giả: baodang96
     */
    public void setTag(String tag) { this.tag = tag; }

    /**
     * Lấy loại nhãn phân nhóm nguồn thông báo ("SYSTEM" hoặc "USER").
     * Không nhận tham số đầu vào, trả về chuỗi tagType.
     * Tác giả: baodang96
     */
    public String getTagType() { return tagType; }

    /**
     * Cập nhật loại nhãn phân nhóm nguồn thông báo.
     * Nhận tham số đầu vào tagType và gán cho thuộc tính tagType.
     * Tác giả: baodang96
     */
    public void setTagType(String tagType) { this.tagType = tagType; }

    /**
     * Lấy mức độ ưu tiên hiển thị của thông báo.
     * Không nhận tham số đầu vào, trả về giá trị Integer priority.
     * Tác giả: baodang96
     */
    public Integer getPriority() { return priority; }

    /**
     * Thiết lập mức độ ưu tiên hiển thị cho thông báo.
     * Nhận tham số đầu vào priority kiểu Integer và gán cho thuộc tính priority.
     * Tác giả: baodang96
     */
    public void setPriority(Integer priority) { this.priority = priority; }
}
