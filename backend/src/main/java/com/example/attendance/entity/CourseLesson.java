package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Buổi học theo lịch của một Lớp học phần (Course).
 * - Mỗi lớp học phần có danh sách các buổi học (Buổi 1 .. Buổi N)
 * - Mỗi buổi học bao gồm: ngày học, số tiết học, tiết bắt đầu, tiết kết thúc (= startPeriod + numPeriods - 1)
 * - Tự động sắp xếp theo thời gian diễn ra tăng dần (lessonDate ASC, startPeriod ASC)
 */
@Entity
@Table(name = "course_lessons", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"course_id", "lesson_order"})
})
public class CourseLesson {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @Column(name = "lesson_order", nullable = false)
    private Integer lessonOrder;

    @Column(name = "lesson_date", nullable = false)
    private LocalDate lessonDate;

    @Column(name = "num_periods", nullable = false)
    private Integer numPeriods;

    @Column(name = "start_period", nullable = false)
    private Integer startPeriod;

    @Column(name = "end_period", nullable = false)
    private Integer endPeriod;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public CourseLesson() {}

    public CourseLesson(Course course, Integer lessonOrder, LocalDate lessonDate, Integer numPeriods, Integer startPeriod) {
        this.course = course;
        this.lessonOrder = lessonOrder;
        this.lessonDate = lessonDate;
        this.numPeriods = numPeriods;
        this.startPeriod = startPeriod;
        this.endPeriod = (startPeriod != null && numPeriods != null) ? (startPeriod + numPeriods - 1) : startPeriod;
    }

    @PrePersist
    protected void onCreate() {
        Instant now = Instant.now();
        if (this.createdAt == null) this.createdAt = now;
        if (this.updatedAt == null) this.updatedAt = now;
        if (this.startPeriod != null && this.numPeriods != null) {
            this.endPeriod = this.startPeriod + this.numPeriods - 1;
        }
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
        if (this.startPeriod != null && this.numPeriods != null) {
            this.endPeriod = this.startPeriod + this.numPeriods - 1;
        }
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }

    public Integer getLessonOrder() { return lessonOrder; }
    public void setLessonOrder(Integer lessonOrder) { this.lessonOrder = lessonOrder; }

    public LocalDate getLessonDate() { return lessonDate; }
    public void setLessonDate(LocalDate lessonDate) { this.lessonDate = lessonDate; }

    public Integer getNumPeriods() { return numPeriods; }
    public void setNumPeriods(Integer numPeriods) {
        this.numPeriods = numPeriods;
        if (this.startPeriod != null && numPeriods != null) {
            this.endPeriod = this.startPeriod + numPeriods - 1;
        }
    }

    public Integer getStartPeriod() { return startPeriod; }
    public void setStartPeriod(Integer startPeriod) {
        this.startPeriod = startPeriod;
        if (startPeriod != null && this.numPeriods != null) {
            this.endPeriod = startPeriod + this.numPeriods - 1;
        }
    }

    public Integer getEndPeriod() { return endPeriod; }
    public void setEndPeriod(Integer endPeriod) { this.endPeriod = endPeriod; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : createdAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
