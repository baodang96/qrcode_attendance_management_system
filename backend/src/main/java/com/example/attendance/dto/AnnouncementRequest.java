package com.example.attendance.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public class AnnouncementRequest {

    @NotBlank(message = "Tiêu đề thông báo không được để trống")
    private String title;

    @NotBlank(message = "Nội dung thông báo không được để trống")
    private String content;

    @NotEmpty(message = "Cần chọn ít nhất một lớp học phần để gửi thông báo")
    private List<Long> courseIds;

    public AnnouncementRequest() {}

    public AnnouncementRequest(String title, String content, List<Long> courseIds) {
        this.title = title;
        this.content = content;
        this.courseIds = courseIds;
    }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public List<Long> getCourseIds() { return courseIds; }
    public void setCourseIds(List<Long> courseIds) { this.courseIds = courseIds; }
}
