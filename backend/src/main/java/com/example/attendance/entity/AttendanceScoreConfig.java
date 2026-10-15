package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "attendance_score_configs")
public class AttendanceScoreConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false, unique = true)
    private Course course; // Cấu hình điểm chuyên cần cho học phần

    @Column(nullable = false)
    private Boolean enabled = false;

    @Column(nullable = false)
    private Double defaultScore = 10.0;

    @Column(nullable = false)
    private Double absentExcusedPenalty = 2.0;

    @Column(nullable = false)
    private Double absentUnexcusedPenalty = 5.0;

    @Column(nullable = false)
    private Double bonusScore = 0.0;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false)
    private Instant updatedAt;

    public AttendanceScoreConfig() {}

    public AttendanceScoreConfig(Course course) {
        this.course = course;
        this.enabled = false;
        this.defaultScore = 10.0;
        this.absentExcusedPenalty = 2.0;
        this.absentUnexcusedPenalty = 5.0;
        this.bonusScore = 0.0;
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

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }

    // Compatibility aliases
    public Course getClassGroup() { return course; }
    public void setClassGroup(Course course) { this.course = course; }

    public Boolean getEnabled() { return enabled != null && enabled; }
    public void setEnabled(Boolean enabled) { this.enabled = enabled; }

    public Double getDefaultScore() { return defaultScore; }
    public void setDefaultScore(Double defaultScore) { this.defaultScore = defaultScore; }

    public Double getAbsentExcusedPenalty() { return absentExcusedPenalty; }
    public void setAbsentExcusedPenalty(Double absentExcusedPenalty) { this.absentExcusedPenalty = absentExcusedPenalty; }

    public Double getAbsentUnexcusedPenalty() { return absentUnexcusedPenalty; }
    public void setAbsentUnexcusedPenalty(Double absentUnexcusedPenalty) { this.absentUnexcusedPenalty = absentUnexcusedPenalty; }

    public Double getBonusScore() { return bonusScore; }
    public void setBonusScore(Double bonusScore) { this.bonusScore = bonusScore; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
