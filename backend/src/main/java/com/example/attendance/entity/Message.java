package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * Tin nhắn trong cuộc hội thoại giữa sinh viên và giảng viên.
 *
 * Tác giả: baodang96
 * @author baodang96
 */
@Entity
@Table(name = "messages")
public class Message {

    // Khóa chính định danh duy nhất của tin nhắn (tự động tăng trong CSDL)
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Cuộc hội thoại chứa tin nhắn này (quan hệ nhiều-một, tải lười LAZY để tránh truy vấn dư thừa)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "conversation_id", nullable = false)
    private Conversation conversation;

    // Người dùng gửi tin nhắn (có thể là sinh viên hoặc giảng viên trong cuộc hội thoại, tải tức thời EAGER)
    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "sender_id", nullable = false)
    private User sender;

    // Nội dung văn bản chi tiết của tin nhắn (cho phép null/rỗng nếu tin nhắn chỉ gửi tệp đính kèm)
    @Column(nullable = true, columnDefinition = "TEXT")
    private String content;

    // Phân loại tin nhắn: TEXT, IMAGE, PDF hoặc MIXED (nullable = true để Hibernate ddl-auto=update an toàn trên bảng đã có dữ liệu cũ)
    @Enumerated(EnumType.STRING)
    @Column(name = "message_type", nullable = true, length = 20)
    private MessageType messageType = MessageType.TEXT;

    // Danh sách tệp đính kèm (ảnh, PDF) lưu trên AWS S3 (quan hệ 1-N)
    @OneToMany(mappedBy = "message", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @OrderBy("displayOrder ASC, id ASC")
    private List<MessageAttachment> attachments = new ArrayList<>();

    // Cờ đánh dấu người nhận đã đọc tin nhắn này hay chưa (mặc định là false - chưa đọc)
    @Column(name = "is_read", nullable = false)
    private Boolean isRead = false;

    // Thời điểm tin nhắn được gửi và lưu vào hệ thống (không cho phép sửa đổi)
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    /**
     * Constructor mặc định không tham số phục vụ cho cơ chế khởi tạo thực thể của JPA/Hibernate.
     * Tác giả: baodang96
     * @author baodang96
     */
    public Message() {}

    /**
     * Constructor khởi tạo một tin nhắn mới trong cuộc hội thoại.
     * Nhận vào cuộc hội thoại (conversation), người gửi (sender) và nội dung tin nhắn (content);
     * gán vào các thuộc tính tương ứng và mặc định đánh dấu trạng thái chưa đọc (isRead = false).
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param conversation Cuộc hội thoại chứa tin nhắn
     * @param sender Người dùng gửi tin nhắn
     * @param content Nội dung văn bản của tin nhắn
     */
    public Message(Conversation conversation, User sender, String content) {
        this.conversation = conversation;
        this.sender = sender;
        this.content = content;
        this.isRead = false;
    }

    /**
     * Hàm callback JPA tự động chạy trước khi lưu bản ghi tin nhắn mới vào CSDL.
     * Nếu createdAt đang null thì gán thời gian hiện tại (Instant.now()), và nếu isRead đang null thì đặt mặc định là false.
     *
     * Tác giả: baodang96
     * @author baodang96
     */
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.isRead == null) {
            this.isRead = false;
        }
        if (this.messageType == null) {
            this.messageType = MessageType.TEXT;
        }
    }

    /**
     * Lấy mã định danh duy nhất (ID) của tin nhắn.
     * Không nhận tham số, trả về giá trị thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return ID của tin nhắn kiểu Long
     */
    public Long getId() { return id; }

    /**
     * Thiết lập mã định danh duy nhất (ID) cho tin nhắn.
     * Nhận vào giá trị id kiểu Long và gán cho thuộc tính id.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param id Giá trị ID cần thiết lập
     */
    public void setId(Long id) { this.id = id; }

    /**
     * Lấy đối tượng cuộc hội thoại mà tin nhắn này thuộc về.
     * Không nhận tham số, trả về thuộc tính conversation.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng Conversation chứa tin nhắn
     */
    public Conversation getConversation() { return conversation; }

    /**
     * Thiết lập cuộc hội thoại chứa tin nhắn này.
     * Nhận vào đối tượng Conversation và gán cho thuộc tính conversation.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param conversation Đối tượng Conversation cần gán
     */
    public void setConversation(Conversation conversation) { this.conversation = conversation; }

    /**
     * Lấy thông tin tài khoản người gửi tin nhắn.
     * Không nhận tham số, trả về đối tượng User trong thuộc tính sender.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Đối tượng User của người gửi
     */
    public User getSender() { return sender; }

    /**
     * Thiết lập tài khoản người gửi cho tin nhắn.
     * Nhận vào đối tượng User và gán cho thuộc tính sender.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param sender Đối tượng User của người gửi cần gán
     */
    public void setSender(User sender) { this.sender = sender; }

    /**
     * Lấy nội dung văn bản của tin nhắn.
     * Không nhận tham số, trả về chuỗi lưu trong thuộc tính content.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Chuỗi nội dung tin nhắn
     */
    public String getContent() { return content; }

    /**
     * Thiết lập nội dung văn bản cho tin nhắn.
     * Nhận vào chuỗi content và gán cho thuộc tính content.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param content Chuỗi nội dung tin nhắn cần gán
     */
    public void setContent(String content) { this.content = content; }

    /**
     * Kiểm tra trạng thái đã đọc của tin nhắn.
     * Trả về true nếu thuộc tính isRead khác null và có giá trị true, ngược lại trả về false.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Boolean cho biết tin nhắn đã được đọc hay chưa
     */
    public Boolean getIsRead() { return isRead != null && isRead; }

    /**
     * Thiết lập trạng thái đã đọc (isRead) cho tin nhắn.
     * Nhận vào giá trị Boolean và cập nhật vào thuộc tính isRead.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param isRead Trạng thái đã đọc cần thiết lập
     */
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    /**
     * Lấy thời điểm gửi tin nhắn.
     * Không nhận tham số, trả về giá trị Instant của thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @return Thời điểm gửi tin nhắn kiểu Instant
     */
    public Instant getCreatedAt() { return createdAt; }

    /**
     * Thiết lập thời điểm gửi cho tin nhắn.
     * Nhận vào đối tượng Instant và gán vào thuộc tính createdAt.
     *
     * Tác giả: baodang96
     * @author baodang96
     * @param createdAt Thời điểm gửi cần thiết lập
     */
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public MessageType getMessageType() { return messageType != null ? messageType : MessageType.TEXT; }
    public void setMessageType(MessageType messageType) { this.messageType = messageType; }

    public List<MessageAttachment> getAttachments() { return attachments; }
    public void setAttachments(List<MessageAttachment> attachments) { this.attachments = attachments; }

    public void addAttachment(MessageAttachment attachment) {
        if (this.attachments == null) {
            this.attachments = new ArrayList<>();
        }
        attachment.setMessage(this);
        this.attachments.add(attachment);
    }
}
