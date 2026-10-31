package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;

/**
 * Lớp danh nghĩa (Administrative / Homeroom Class).
 * Ví dụ: DHKTPM17A, DHCNTT16B...
 * Mỗi sinh viên thuộc 1 lớp danh nghĩa duy nhất (thông qua User.classGroup).
 * Không còn quan hệ trực tiếp với Course (học phần).
 */
@Entity
@Table(name = "class_groups")
public class ClassGroup {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name; // Tên lớp danh nghĩa (DHKTPM17A, DHCNTT16B,...)

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department; // Khoa trực thuộc của lớp danh nghĩa

    @Column(name = "status", nullable = false)
    private Boolean status = true;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public ClassGroup() {}

    public ClassGroup(Long id, String name, Department department) {
        this.id = id;
        this.name = name;
        this.department = department;
        this.status = true;
    }

    public ClassGroup(String name) {
        this.name = name;
        this.status = true;
    }

    public ClassGroup(String name, Department department) {
        this.name = name;
        this.department = department;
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
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }

    public Boolean getStatus() { return status != null ? status : true; }
    public void setStatus(Boolean status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
