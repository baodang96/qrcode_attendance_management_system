package com.example.attendance.dto;

import com.example.attendance.entity.NotificationLog;
import java.time.Instant;

public class NotificationResponse {
    private Long id;
    private String type;
    private String title;
    private String body;
    private String dataJson;
    private Boolean isRead;
    private Instant createdAt;

    private String tag;
    private String tagType; // "SYSTEM" | "USER"
    private Integer priority; // 1: SYSTEM (highest), 2: USER (lecturer)

    public NotificationResponse() {}

    public NotificationResponse(NotificationLog log) {
        this.id = log.getId();
        this.type = log.getType();
        this.title = log.getTitle();
        this.body = log.getBody();
        this.dataJson = log.getDataJson();
        this.isRead = log.getIsRead();
        this.createdAt = log.getCreatedAt();

        // Check if from ADMIN/SYSTEM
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
                    int start = log.getDataJson().indexOf("\"senderName\":\"") + 14;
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

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getType() { return type; }
    public void setType(String type) { this.type = type; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getBody() { return body; }
    public void setBody(String body) { this.body = body; }

    public String getDataJson() { return dataJson; }
    public void setDataJson(String dataJson) { this.dataJson = dataJson; }

    public Boolean getIsRead() { return isRead; }
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public String getTag() { return tag; }
    public void setTag(String tag) { this.tag = tag; }

    public String getTagType() { return tagType; }
    public void setTagType(String tagType) { this.tagType = tagType; }

    public Integer getPriority() { return priority; }
    public void setPriority(Integer priority) { this.priority = priority; }
}
