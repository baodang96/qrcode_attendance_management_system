package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "student_enrollments",
       uniqueConstraints = @UniqueConstraint(columnNames = {"course_id", "student_id"}))
public class StudentEnrollment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course; // Lớp học phần mà sinh viên đăng ký học

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @Column(nullable = false, updatable = false)
    private Instant enrolledAt;

    @Column(name = "exam_banned", columnDefinition = "boolean default false")
    private Boolean examBanned = false;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public StudentEnrollment() {}

    public StudentEnrollment(Long id, Course course, User student) {
        this.id = id;
        this.course = course;
        this.student = student;
        this.examBanned = false;
    }

    public StudentEnrollment(Course course, User student) {
        this.course = course;
        this.student = student;
        this.examBanned = false;
    }

    @PrePersist
    protected void onCreate() {
        if (this.enrolledAt == null) {
            this.enrolledAt = Instant.now();
        }
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
        }
        if (this.examBanned == null) {
            this.examBanned = false;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }

    // Backward-compatibility alias
    public Course getClassGroup() { return course; }
    public void setClassGroup(Course course) { this.course = course; }

    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }

    public Instant getEnrolledAt() { return enrolledAt; }
    public void setEnrolledAt(Instant enrolledAt) { this.enrolledAt = enrolledAt; }

    public Boolean getExamBanned() { return examBanned != null && examBanned; }
    public void setExamBanned(Boolean examBanned) { this.examBanned = examBanned; }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : enrolledAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
