package com.example.attendance.dto;

import java.util.List;

/**
 * DTO chứa dữ liệu yêu cầu khởi tạo hàng loạt nhiều lớp học phần trong cùng một học kỳ.
 */
public class BulkCreateClassRequest {
    private Long semesterId;
    private List<BulkClassItemDto> classes;
    private Boolean acceptStudentScheduleConflicts;

    public BulkCreateClassRequest() {}

    public Long getSemesterId() {
        return semesterId;
    }

    public void setSemesterId(Long semesterId) {
        this.semesterId = semesterId;
    }

    public List<BulkClassItemDto> getClasses() {
        return classes;
    }

    public void setClasses(List<BulkClassItemDto> classes) {
        this.classes = classes;
    }

    public Boolean getAcceptStudentScheduleConflicts() {
        return acceptStudentScheduleConflicts;
    }

    public void setAcceptStudentScheduleConflicts(Boolean acceptStudentScheduleConflicts) {
        this.acceptStudentScheduleConflicts = acceptStudentScheduleConflicts;
    }
}
