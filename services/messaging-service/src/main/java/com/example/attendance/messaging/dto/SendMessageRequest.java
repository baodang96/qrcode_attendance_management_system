package com.example.attendance.messaging.dto;

import jakarta.validation.constraints.NotBlank;

public class SendMessageRequest {

    private Long conversationId;
    private Long courseId;
    private Long recipientId;

    @NotBlank(message = "Nội dung tin nhắn không được để trống")
    private String content;

    public SendMessageRequest() {}

    public SendMessageRequest(Long conversationId, String content) {
        this.conversationId = conversationId;
        this.content = content;
    }

    public SendMessageRequest(Long courseId, Long recipientId, String content) {
        this.courseId = courseId;
        this.recipientId = recipientId;
        this.content = content;
    }

    public Long getConversationId() { return conversationId; }
    public void setConversationId(Long conversationId) { this.conversationId = conversationId; }
    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }
    public Long getRecipientId() { return recipientId; }
    public void setRecipientId(Long recipientId) { this.recipientId = recipientId; }
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
}
