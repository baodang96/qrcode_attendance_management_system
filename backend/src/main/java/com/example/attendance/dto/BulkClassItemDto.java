package com.example.attendance.dto;

import java.util.List;

/**
 * DTO biểu diễn thông tin cấu hình của một lớp học phần trong yêu cầu tạo hàng loạt (Bulk Create).
 */
public class BulkClassItemDto {
    private String name;
    private Long subjectId;
    private String code;
    private Long lecturerId;
    private Integer totalSessions;
    private Integer totalPeriods;
    private List<CourseLessonDto> lessons;
    private List<StudentImportDto> students;

    public BulkClassItemDto() {}

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public Long getSubjectId() {
        return subjectId;
    }

    public void setSubjectId(Long subjectId) {
        this.subjectId = subjectId;
    }

    public String getCode() {
        return code;
    }

    public void setCode(String code) {
        this.code = code;
    }

    public Long getLecturerId() {
        return lecturerId;
    }

    public void setLecturerId(Long lecturerId) {
        this.lecturerId = lecturerId;
    }

    public Integer getTotalSessions() {
        return totalSessions;
    }

    public void setTotalSessions(Integer totalSessions) {
        this.totalSessions = totalSessions;
    }

    public Integer getTotalPeriods() {
        return totalPeriods;
    }

    public void setTotalPeriods(Integer totalPeriods) {
        this.totalPeriods = totalPeriods;
    }

    public List<CourseLessonDto> getLessons() {
        return lessons;
    }

    public void setLessons(List<CourseLessonDto> lessons) {
        this.lessons = lessons;
    }

    public List<StudentImportDto> getStudents() {
        return students;
    }

    public void setStudents(List<StudentImportDto> students) {
        this.students = students;
    }
}
