package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "student_enrollments",
       uniqueConstraints = @UniqueConstraint(columnNames = {"class_group_id", "student_id"}))
public class StudentEnrollment {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "class_group_id", nullable = false)
    private ClassGroup classGroup;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "student_id", nullable = false)
    private User student;

    @Column(nullable = false, updatable = false)
    private Instant enrolledAt;

    public StudentEnrollment() {}

    public StudentEnrollment(ClassGroup classGroup, User student) {
        this.classGroup = classGroup;
        this.student = student;
    }

    @PrePersist
    protected void onCreate() {
        if (this.enrolledAt == null) {
            this.enrolledAt = Instant.now();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public ClassGroup getClassGroup() { return classGroup; }
    public void setClassGroup(ClassGroup classGroup) { this.classGroup = classGroup; }

    public User getStudent() { return student; }
    public void setStudent(User student) { this.student = student; }

    public Instant getEnrolledAt() { return enrolledAt; }
    public void setEnrolledAt(Instant enrolledAt) { this.enrolledAt = enrolledAt; }
}
