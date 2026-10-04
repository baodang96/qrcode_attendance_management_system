package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "courses")
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, unique = true)
    private String code;

    @Column(name = "total_sessions", nullable = false)
    private Integer totalSessions = 15;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "semester_id")
    private Semester semester;

    @Column(name = "status", nullable = false)
    private Boolean status = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public Course() {}

    public Course(String name, String code, Semester semester) {
        this.name = name;
        this.code = code;
        this.semester = semester;
        this.totalSessions = 15;
        this.status = true;
    }

    public Course(String name, String code, Semester semester, Integer totalSessions) {
        this.name = name;
        this.code = code;
        this.semester = semester;
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
        this.status = true;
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
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public Integer getTotalSessions() { return totalSessions != null ? totalSessions : 15; }
    public void setTotalSessions(Integer totalSessions) {
        this.totalSessions = (totalSessions != null && totalSessions > 0) ? totalSessions : 15;
    }

    public Semester getSemester() { return semester; }
    public void setSemester(Semester semester) { this.semester = semester; }

    public Boolean getStatus() { return status != null ? status : true; }
    public void setStatus(Boolean status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
