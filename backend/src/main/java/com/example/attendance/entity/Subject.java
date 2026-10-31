package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "subjects")
public class Subject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String code; // Mã môn học, vd: 4203001, CS201

    @Column(nullable = false)
    private String name; // Tên môn học, vd: Lập Trình Web (Java Spring)

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id", nullable = false)
    private Department department; // Mỗi môn học thuộc một khoa duy nhất

    @Column(name = "credits", nullable = false)
    private Integer credits = 3;

    @Column(name = "status", nullable = false)
    private Boolean status = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public Subject() {}

    public Subject(Long id, String code, String name, Department department, Integer credits) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.department = department;
        this.credits = (credits != null && credits > 0) ? credits : 3;
        this.status = true;
    }

    public Subject(String code, String name, Department department, Integer credits) {
        this.code = code;
        this.name = name;
        this.department = department;
        this.credits = (credits != null && credits > 0) ? credits : 3;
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
        if (this.credits == null || this.credits <= 0) {
            this.credits = 3;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }

    public Integer getCredits() { return credits != null ? credits : 3; }
    public void setCredits(Integer credits) { this.credits = credits; }

    public Boolean getStatus() { return status != null ? status : true; }
    public void setStatus(Boolean status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
