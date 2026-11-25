package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;

/**
 * DTO chứa dữ liệu yêu cầu gửi tin nhắn từ client lên hệ thống,
 * hỗ trợ gửi tiếp vào cuộc hội thoại đã có sẵn hoặc khởi tạo tin nhắn mới theo môn học và người nhận.
 * Tác giả: baodang96
 */
public class SendMessageRequest {

    // Mã định danh của cuộc hội thoại hiện có (nếu gửi tin nhắn tiếp nối trong hội thoại cũ)
    private Long conversationId;
    // Mã định danh của môn học / lớp học liên quan khi tạo mới cuộc hội thoại trao đổi
    private Long courseId;
    // Mã định danh của người dùng nhận tin nhắn (khi bắt đầu cuộc hội thoại mới chưa có conversationId)
    private Long recipientId;

    // Nội dung văn bản của tin nhắn cần gửi đi (bắt buộc không được rỗng hoặc chỉ chứa khoảng trắng)
    @NotBlank(message = "Nội dung tin nhắn không được để trống")
    private String content;

    /**
     * Khởi tạo đối tượng SendMessageRequest mặc định không tham số.
     * Tác giả: baodang96
     */
    public SendMessageRequest() {}

    /**
     * Khởi tạo đối tượng SendMessageRequest để gửi tin nhắn vào một cuộc hội thoại đã tồn tại.
     * Nhận tham số đầu vào conversationId và content, sau đó gán vào hai thuộc tính tương ứng của đối tượng.
     * Tác giả: baodang96
     */
    public SendMessageRequest(Long conversationId, String content) {
        this.conversationId = conversationId;
        this.content = content;
    }

    /**
     * Khởi tạo đối tượng SendMessageRequest để gửi tin nhắn mới tới người nhận gắn với một khóa học cụ thể.
     * Nhận tham số đầu vào courseId, recipientId và content, gán vào các thuộc tính tương ứng của đối tượng.
     * Tác giả: baodang96
     */
    public SendMessageRequest(Long courseId, Long recipientId, String content) {
        this.courseId = courseId;
        this.recipientId = recipientId;
        this.content = content;
    }

    /**
     * Lấy mã định danh của cuộc hội thoại nhận tin nhắn.
     * Không nhận tham số đầu vào, trả về giá trị Long conversationId.
     * Tác giả: baodang96
     */
    public Long getConversationId() { return conversationId; }

    /**
     * Thiết lập mã định danh của cuộc hội thoại nhận tin nhắn.
     * Nhận tham số đầu vào conversationId kiểu Long và gán cho thuộc tính conversationId.
     * Tác giả: baodang96
     */
    public void setConversationId(Long conversationId) { this.conversationId = conversationId; }

    /**
     * Lấy mã định danh của môn học gắn với cuộc hội thoại.
     * Không nhận tham số đầu vào, trả về giá trị Long courseId.
     * Tác giả: baodang96
     */
    public Long getCourseId() { return courseId; }

    /**
     * Thiết lập mã định danh của môn học gắn với cuộc hội thoại.
     * Nhận tham số đầu vào courseId kiểu Long và gán cho thuộc tính courseId.
     * Tác giả: baodang96
     */
    public void setCourseId(Long courseId) { this.courseId = courseId; }

    /**
     * Lấy mã định danh của người dùng nhận tin nhắn.
     * Không nhận tham số đầu vào, trả về giá trị Long recipientId.
     * Tác giả: baodang96
     */
    public Long getRecipientId() { return recipientId; }

    /**
     * Thiết lập mã định danh cho người dùng nhận tin nhắn.
     * Nhận tham số đầu vào recipientId kiểu Long và gán cho thuộc tính recipientId.
     * Tác giả: baodang96
     */
    public void setRecipientId(Long recipientId) { this.recipientId = recipientId; }

    /**
     * Lấy nội dung văn bản của tin nhắn cần gửi.
     * Không nhận tham số đầu vào, trả về chuỗi content.
     * Tác giả: baodang96
     */
    public String getContent() { return content; }

    /**
     * Cập nhật nội dung văn bản cho tin nhắn cần gửi.
     * Nhận tham số đầu vào content và gán cho thuộc tính content.
     * Tác giả: baodang96
     */
    public void setContent(String content) { this.content = content; }
}
