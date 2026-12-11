package com.example.attendance.dto;

import com.example.attendance.entity.Message;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * DTO biểu diễn thông tin chi tiết của một tin nhắn trong cuộc trò chuyện giữa giảng viên và sinh viên,
 * dùng để truyền tải dữ liệu tin nhắn từ tầng Entity sang phản hồi JSON cho client.
 * Tác giả: baodang96
 */
public class MessageDTO {
    // Mã định danh duy nhất của tin nhắn
    private Long id;
    // Mã định danh của cuộc hội thoại chứa tin nhắn này
    private Long conversationId;
    // Mã định danh của người dùng gửi tin nhắn
    private Long senderId;
    // Họ và tên hiển thị của người gửi tin nhắn
    private String senderName;
    // Vai trò của người gửi tin nhắn trong hệ thống (ví dụ: LECTURER, STUDENT, ADMIN)
    private String senderRole;
    // Nội dung văn bản của tin nhắn
    private String content;
    // Loại tin nhắn (TEXT, IMAGE, PDF, MIXED)
    private String messageType = "TEXT";
    // Danh sách tệp đính kèm (Ảnh / PDF) kèm Presigned URL
    private List<MessageAttachmentDTO> attachments = new ArrayList<>();
    // Trạng thái đánh dấu người nhận đã đọc tin nhắn hay chưa (true: đã đọc, false: chưa đọc)
    private Boolean isRead;
    // Thời điểm tin nhắn được khởi tạo và gửi đi trên hệ thống
    private Instant createdAt;

    /**
     * Khởi tạo đối tượng MessageDTO rỗng không tham số (phục vụ cơ chế serialize/deserialize JSON).
     * Tác giả: baodang96
     */
    public MessageDTO() {}

    /**
     * Khởi tạo đối tượng MessageDTO bằng cách ánh xạ dữ liệu trực tiếp từ thực thể Message.
     * Nhận vào đối tượng entity Message, trích xuất id tin nhắn, id cuộc hội thoại, thông tin người gửi
     * (id, tên, tên enum vai trò), nội dung, trạng thái đã đọc và thời gian tạo để gán vào các thuộc tính DTO.
     * Tác giả: baodang96
     */
    public MessageDTO(Message message) {
        this(message, new ArrayList<>());
    }

    public MessageDTO(Message message, List<MessageAttachmentDTO> attachments) {
        this.id = message.getId();
        this.conversationId = message.getConversation().getId();
        this.senderId = message.getSender().getId();
        this.senderName = message.getSender().getName();
        this.senderRole = message.getSender().getRole().name();
        this.content = message.getContent() != null ? message.getContent() : "";
        this.messageType = message.getMessageType().name();
        this.attachments = attachments != null ? attachments : new ArrayList<>();
        this.isRead = message.getIsRead();
        this.createdAt = message.getCreatedAt();
    }

    /**
     * Lấy mã định danh của tin nhắn.
     * Không nhận tham số đầu vào, trả về giá trị Long id.
     * Tác giả: baodang96
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh cho tin nhắn.
     * Nhận tham số đầu vào id kiểu Long và gán cho thuộc tính id của đối tượng.
     * Tác giả: baodang96
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy mã định danh của cuộc hội thoại chứa tin nhắn.
     * Không nhận tham số đầu vào, trả về giá trị Long conversationId.
     * Tác giả: baodang96
     */
    public Long getConversationId() { return conversationId; }

    /**
     * Thiết lập mã định danh cuộc hội thoại chứa tin nhắn.
     * Nhận tham số đầu vào conversationId kiểu Long và gán cho thuộc tính conversationId.
     * Tác giả: baodang96
     */
    public void setConversationId(Long conversationId) { this.conversationId = conversationId; }

    /**
     * Lấy mã định danh của người gửi tin nhắn.
     * Không nhận tham số đầu vào, trả về giá trị Long senderId.
     * Tác giả: baodang96
     */
    public Long getSenderId() { return senderId; }

    /**
     * Thiết lập mã định danh của người gửi tin nhắn.
     * Nhận tham số đầu vào senderId kiểu Long và gán cho thuộc tính senderId.
     * Tác giả: baodang96
     */
    public void setSenderId(Long senderId) { this.senderId = senderId; }

    /**
     * Lấy họ và tên của người gửi tin nhắn.
     * Không nhận tham số đầu vào, trả về chuỗi senderName.
     * Tác giả: baodang96
     */
    public String getSenderName() { return senderName; }

    /**
     * Cập nhật họ và tên của người gửi tin nhắn.
     * Nhận tham số đầu vào senderName và gán cho thuộc tính senderName.
     * Tác giả: baodang96
     */
    public void setSenderName(String senderName) { this.senderName = senderName; }

    /**
     * Lấy vai trò của người gửi tin nhắn.
     * Không nhận tham số đầu vào, trả về chuỗi senderRole.
     * Tác giả: baodang96
     */
    public String getSenderRole() { return senderRole; }

    /**
     * Cập nhật vai trò của người gửi tin nhắn.
     * Nhận tham số đầu vào senderRole và gán cho thuộc tính senderRole.
     * Tác giả: baodang96
     */
    public void setSenderRole(String senderRole) { this.senderRole = senderRole; }

    /**
     * Lấy nội dung văn bản của tin nhắn.
     * Không nhận tham số đầu vào, trả về chuỗi content.
     * Tác giả: baodang96
     */
    public String getContent() { return content; }

    /**
     * Cập nhật nội dung văn bản cho tin nhắn.
     * Nhận tham số đầu vào content và gán cho thuộc tính content.
     * Tác giả: baodang96
     */
    public void setContent(String content) { this.content = content; }

    /**
     * Lấy trạng thái đã đọc của tin nhắn.
     * Không nhận tham số đầu vào, trả về giá trị Boolean isRead.
     * Tác giả: baodang96
     */
    public Boolean getIsRead() { return isRead; }

    /**
     * Cập nhật trạng thái đã đọc cho tin nhắn.
     * Nhận tham số đầu vào isRead kiểu Boolean và gán cho thuộc tính isRead.
     * Tác giả: baodang96
     */
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    /**
     * Lấy mốc thời gian tạo tin nhắn.
     * Không nhận tham số đầu vào, trả về đối tượng Instant createdAt.
     * Tác giả: baodang96
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập mốc thời gian tạo cho tin nhắn.
     * Nhận tham số đầu vào createdAt kiểu Instant và gán cho thuộc tính createdAt.
     * Tác giả: baodang96
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public String getMessageType() { return messageType; }
    public void setMessageType(String messageType) { this.messageType = messageType; }

    public List<MessageAttachmentDTO> getAttachments() { return attachments; }
    public void setAttachments(List<MessageAttachmentDTO> attachments) {
        this.attachments = attachments != null ? attachments : new ArrayList<>();
    }
}
