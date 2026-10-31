package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "attendance_score_configs")
public class AttendanceScoreConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false, unique = true)
    private Course course; // Cấu hình điểm chuyên cần cho học phần

    @Column(nullable = false)
    private Boolean enabled = false;

    @Column(nullable = false)
    private Double defaultScore = 10.0;

    @Column(nullable = false)
    private Double absentPenalty = 1.0;

    @Column(nullable = false)
    private Double latePenalty = 0.5;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    public AttendanceScoreConfig() {}

    public AttendanceScoreConfig(Long id, Course course) {
        this.id = id;
        this.course = course;
        this.enabled = false;
        this.defaultScore = 10.0;
        this.absentPenalty = 1.0;
        this.latePenalty = 0.5;
    }

    public AttendanceScoreConfig(Course course) {
        this.course = course;
        this.enabled = false;
        this.defaultScore = 10.0;
        this.absentPenalty = 1.0;
        this.latePenalty = 0.5;
    }

    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }

    // Compatibility aliases
    public Course getClassGroup() { return course; }
    public void setClassGroup(Course course) { this.course = course; }

    public Boolean getEnabled() { return enabled != null && enabled; }
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    public Double getDefaultScore() { return defaultScore; }
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    public Double getAbsentPenalty() { return absentPenalty; }
    public void setAbsentPenalty(Double absentPenalty) { this.absentPenalty = absentPenalty; }

    public Double getLatePenalty() { return latePenalty; }
    public void setLatePenalty(Double latePenalty) { this.latePenalty = latePenalty; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
