package com.example.attendance.dto;

import com.example.attendance.entity.Announcement;
import com.example.attendance.entity.AnnouncementCourse;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

public class AnnouncementResponse {
    private Long id;
    private String title;
    private String content;
    private Long senderId;
    private String senderName;
    private List<String> courseNames;
    private List<Long> courseIds;
    private Instant createdAt;

    public AnnouncementResponse() {}

    public AnnouncementResponse(Announcement announcement) {
        this.id = announcement.getId();
        this.title = announcement.getTitle();
        this.content = announcement.getContent();
        if (announcement.getSender() != null) {
            this.senderId = announcement.getSender().getId();
            this.senderName = announcement.getSender().getName();
        }
        if (announcement.getCourses() != null) {
            this.courseNames = announcement.getCourses().stream()
                    .map(ac -> ac.getCourse() != null ? ac.getCourse().getName() : "")
                    .collect(Collectors.toList());
            this.courseIds = announcement.getCourses().stream()
                    .map(ac -> ac.getCourse() != null ? ac.getCourse().getId() : null)
                    .collect(Collectors.toList());
        }
        this.createdAt = announcement.getCreatedAt();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public Long getSenderId() { return senderId; }
    public void setSenderId(Long senderId) { this.senderId = senderId; }

    public String getSenderName() { return senderName; }
    public void setSenderName(String senderName) { this.senderName = senderName; }

    public List<String> getCourseNames() { return courseNames; }
    public void setCourseNames(List<String> courseNames) { this.courseNames = courseNames; }

    public List<Long> getCourseIds() { return courseIds; }
    public void setCourseIds(List<Long> courseIds) { this.courseIds = courseIds; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
}
