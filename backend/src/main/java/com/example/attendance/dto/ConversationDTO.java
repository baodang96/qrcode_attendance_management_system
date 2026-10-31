package com.example.attendance.dto;

import com.example.attendance.entity.Conversation;
import com.example.attendance.entity.Message;
import com.example.attendance.entity.User;

import java.time.Instant;

public class ConversationDTO {
    private Long id;
    private Long courseId;
    private String courseName;
    private String courseCode;

    // Thông tin học kỳ
    private Long semesterId;
    private String semesterName;
    private Boolean isSemesterActive = true;

    // Thông tin người đối thoại (partner)
    private Long partnerId;
    private String partnerName;
    private String partnerRole;
    private String partnerStudentCode;

    private String lastMessage;
    private Instant lastMessageTime;
    private long unreadCount;

    public ConversationDTO() {}

    public static ConversationDTO from(Conversation conv, Long currentUserId, Message lastMsg, long unreadCount) {
        ConversationDTO dto = new ConversationDTO();
        dto.setId(conv.getId());

        if (conv.getCourse() != null) {
            dto.setCourseId(conv.getCourse().getId());
            dto.setCourseName(conv.getCourse().getName());
            dto.setCourseCode(conv.getCourse().getCode());

            if (conv.getCourse().getSemester() != null) {
                com.example.attendance.entity.Semester sem = conv.getCourse().getSemester();
                dto.setSemesterId(sem.getId());
                dto.setSemesterName(sem.getName());
                java.time.LocalDate today = java.time.LocalDate.now();
                boolean active = sem.getEndDate() == null || !today.isAfter(sem.getEndDate());
                dto.setIsSemesterActive(active);
            } else {
                dto.setIsSemesterActive(true);
            }
        }

        // Xác định ai là partner đối diện
        User partner = conv.getStudent().getId().equals(currentUserId) ? conv.getLecturer() : conv.getStudent();
        if (partner != null) {
            dto.setPartnerId(partner.getId());
            dto.setPartnerName(partner.getName());
            dto.setPartnerRole(partner.getRole().name());
            dto.setPartnerStudentCode(partner.getStudentCode());
        }

        if (lastMsg != null) {
            dto.setLastMessage(lastMsg.getContent());
            dto.setLastMessageTime(lastMsg.getCreatedAt());
        } else {
            dto.setLastMessageTime(conv.getUpdatedAt());
        }

        dto.setUnreadCount(unreadCount);
        return dto;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }

    public String getCourseName() { return courseName; }
    public void setCourseName(String courseName) { this.courseName = courseName; }

    public String getCourseCode() { return courseCode; }
    public void setCourseCode(String courseCode) { this.courseCode = courseCode; }

    public Long getSemesterId() { return semesterId; }
    public void setSemesterId(Long semesterId) { this.semesterId = semesterId; }

    public String getSemesterName() { return semesterName; }
    public void setSemesterName(String semesterName) { this.semesterName = semesterName; }

    public Boolean getIsSemesterActive() { return isSemesterActive; }
    public void setIsSemesterActive(Boolean isSemesterActive) { this.isSemesterActive = isSemesterActive; }

    public Long getPartnerId() { return partnerId; }
    public void setPartnerId(Long partnerId) { this.partnerId = partnerId; }

    public String getPartnerName() { return partnerName; }
    public void setPartnerName(String partnerName) { this.partnerName = partnerName; }

    public String getPartnerRole() { return partnerRole; }
    public void setPartnerRole(String partnerRole) { this.partnerRole = partnerRole; }

    public String getPartnerStudentCode() { return partnerStudentCode; }
    public void setPartnerStudentCode(String partnerStudentCode) { this.partnerStudentCode = partnerStudentCode; }

    public String getLastMessage() { return lastMessage; }
    public void setLastMessage(String lastMessage) { this.lastMessage = lastMessage; }

    public Instant getLastMessageTime() { return lastMessageTime; }
    public void setLastMessageTime(Instant lastMessageTime) { this.lastMessageTime = lastMessageTime; }

    public long getUnreadCount() { return unreadCount; }
    public void setUnreadCount(long unreadCount) { this.unreadCount = unreadCount; }
}
