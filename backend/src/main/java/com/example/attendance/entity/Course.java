package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Học phần / Lớp học phần (Course Section).
 * - Thuộc một Môn học (Subject)
 * - Thuộc một Học kỳ (Semester)
 * - Có Tên lớp học phần (name: nhập tùy ý, không trùng lặp nếu cùng môn học và học kỳ)
 * - Có Giảng viên phụ trách (lecturer)
 * - Có thuộc tính is_active: tự động false nếu học kỳ đã kết thúc (so với semester.end_date)
 */
@Entity
@Table(name = "courses", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"semester_id", "subject_id", "name"})
})
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code")
    private String code;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject; // Môn học (Mã môn, Tên môn, Khoa)

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "semester_id")
    private Semester semester; // Học kỳ

    @Column(nullable = false)
    private String name; // Tên lớp học phần (vd: DHKTPM17A - Nhóm 1, LHP01,...)

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "lecturer_id")
    private User lecturer; // Giảng viên phụ trách

    @Column(name = "total_sessions", nullable = false)
    private Integer totalSessions = 15;

    @Column(name = "total_periods", nullable = false)
    private Integer totalPeriods = 45;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    @Column(name = "status", nullable = false)
    private Boolean status = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public Course() {}

    public Course(Long id, Subject subject, String name, Semester semester, User lecturer, Integer totalSessions) {
        this.id = id;
        this.subject = subject;
        this.name = name;
        this.semester = semester;
        this.lecturer = lecturer;
        this.totalSessions = totalSessions != null ? totalSessions : 15;
        this.isActive = true;
        this.status = true;
    }

    public Course(Subject subject, String name, Semester semester, User lecturer, Integer totalSessions) {
        this.subject = subject;
        this.name = name;
        this.semester = semester;
        this.lecturer = lecturer;
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
        this.status = true;
        this.isActive = true;
        this.code = subject != null ? subject.getCode() : null;
    }

    public Course(Subject subject, String name, String code, Semester semester, User lecturer, Integer totalSessions) {
        this.subject = subject;
        this.name = name;
        this.code = code;
        this.semester = semester;
        this.lecturer = lecturer;
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
        this.status = true;
        this.isActive = true;
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
        }
        if (this.status == null) {
            this.status = true;
        }
        if (this.totalSessions == null || this.totalSessions <= 0) {
            this.totalSessions = 15;
        }
        if (this.totalPeriods == null || this.totalPeriods <= 0) {
            this.totalPeriods = this.totalSessions * 3;
        }
        if (this.isActive == null) {
            this.isActive = true;
        }
        if (this.code == null || this.code.isBlank()) {
            if (this.subject != null && this.subject.getCode() != null) {
                this.code = this.subject.getCode();
            }
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
        if (this.code == null || this.code.isBlank()) {
            if (this.subject != null && this.subject.getCode() != null) {
                this.code = this.subject.getCode();
            }
        }
    }

    /**
     * Tự động kiểm tra trạng thái hoạt động của học phần.
     * Nếu học kỳ đã kết thúc (end_date trước hôm nay) -> isActive = false.
     */
    public boolean calculateIsActive() {
        if (Boolean.FALSE.equals(this.status)) return false;
        if (this.semester != null && this.semester.getEndDate() != null) {
            if (this.semester.getEndDate().isBefore(LocalDate.now(com.example.attendance.service.CourseLessonService.VN_ZONE))) {
                return false;
            }
        }
        return this.isActive != null ? this.isActive : true;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCode() {
        return (code != null && !code.isBlank()) ? code : (subject != null ? subject.getCode() : "");
    }
    public void setCode(String code) { this.code = code; }

    public Subject getSubject() { return subject; }
    public void setSubject(Subject subject) { this.subject = subject; }

    public Semester getSemester() { return semester; }
    public void setSemester(Semester semester) { this.semester = semester; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public User getLecturer() { return lecturer; }
    public void setLecturer(User lecturer) { this.lecturer = lecturer; }

    public Integer getTotalSessions() { return totalSessions != null ? totalSessions : 15; }
    public void setTotalSessions(Integer totalSessions) {
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
    }

    public Integer getTotalPeriods() { return totalPeriods != null ? totalPeriods : (getTotalSessions() * 3); }
    public void setTotalPeriods(Integer totalPeriods) {
        this.totalPeriods = (totalPeriods != null && totalPeriods > 0) ? totalPeriods : (getTotalSessions() * 3);
    }

    public Boolean getIsActive() { return calculateIsActive(); }
    public void setIsActive(Boolean isActive) { this.isActive = isActive; }

    public Boolean getStatus() { return status != null ? status : true; }
    public void setStatus(Boolean status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
