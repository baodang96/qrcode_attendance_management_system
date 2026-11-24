package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "class_sessions")
public class ClassSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Version
    private Long version;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course; // Lớp học phần của phiên điểm danh

    @OneToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "lesson_id", unique = true)
    private CourseLesson lesson; // Buổi học gắn với phiên điểm danh (1-1)

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "lecturer_id", nullable = false)
    private User lecturer;

    @Column(nullable = false)
    private Instant startedAt;

    private Instant endedAt;

    @Column(nullable = false, unique = true)
    private String qrToken;

    @Column(nullable = false)
    private Instant qrExpiresAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SessionStatus status;

    @Column(name = "reopened_at")
    private Instant reopenedAt;

    @Column(name = "original_expired_at")
    private Instant originalExpiredAt;

    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    @Column(name = "max_radius_meters")
    private Double maxRadiusMeters;

    @Column(name = "updated_at")
    private Instant updatedAt;

    public ClassSession() {}

    public ClassSession(Long id, Course course, User lecturer, Instant startedAt,
                        String qrToken, Instant qrExpiresAt) {
        this.id = id;
        this.course = course;
        this.lecturer = lecturer;
        this.startedAt = startedAt;
        this.qrToken = qrToken;
        this.qrExpiresAt = qrExpiresAt;
        this.status = SessionStatus.ACTIVE;
    }

    public ClassSession(Course course, User lecturer, Instant startedAt,
                        String qrToken, Instant qrExpiresAt) {
        this.course = course;
        this.lecturer = lecturer;
        this.startedAt = startedAt;
        this.qrToken = qrToken;
        this.qrExpiresAt = qrExpiresAt;
        this.status = SessionStatus.ACTIVE;
    }

    @PrePersist
    protected void onCreate() {
        if (this.updatedAt == null) {
            this.updatedAt = Instant.now();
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

    public CourseLesson getLesson() { return lesson; }
    public void setLesson(CourseLesson lesson) { this.lesson = lesson; }

    // Compatibility aliases
    public Course getClassGroup() { return course; }
    public void setClassGroup(Course course) { this.course = course; }

    public User getLecturer() { return lecturer; }
    public void setLecturer(User lecturer) { this.lecturer = lecturer; }

    public Instant getStartedAt() { return startedAt; }
    public void setStartedAt(Instant startedAt) { this.startedAt = startedAt; }

    public Instant getEndedAt() { return endedAt; }
    public void setEndedAt(Instant endedAt) { this.endedAt = endedAt; }

    public String getQrToken() { return qrToken; }
    public void setQrToken(String qrToken) { this.qrToken = qrToken; }

    public Instant getQrExpiresAt() { return qrExpiresAt; }
    public void setQrExpiresAt(Instant qrExpiresAt) { this.qrExpiresAt = qrExpiresAt; }

    public SessionStatus getStatus() { return status; }
    public void setStatus(SessionStatus status) { this.status = status; }

    public Instant getReopenedAt() { return reopenedAt; }
    public void setReopenedAt(Instant reopenedAt) { this.reopenedAt = reopenedAt; }

    public Instant getOriginalExpiredAt() { return originalExpiredAt; }
    public void setOriginalExpiredAt(Instant originalExpiredAt) { this.originalExpiredAt = originalExpiredAt; }

    public Double getLatitude() { return latitude; }
    public void setLatitude(Double latitude) { this.latitude = latitude; }

    public Double getLongitude() { return longitude; }
    public void setLongitude(Double longitude) { this.longitude = longitude; }

    public Double getMaxRadiusMeters() { return maxRadiusMeters; }
    public void setMaxRadiusMeters(Double maxRadiusMeters) { this.maxRadiusMeters = maxRadiusMeters; }

    public boolean isGeofencingEnabled() {
        return latitude != null && longitude != null && maxRadiusMeters != null && maxRadiusMeters > 0;
    }

    public Instant getUpdatedAt() { return updatedAt != null ? updatedAt : startedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    /**
     * Kiểm tra phiên có thể mở lại (gia hạn đi trễ) không ở mức cơ bản:
     * - Trạng thái phải là EXPIRED (chưa đóng sang CLOSED)
     * - Chưa từng gia hạn lần nào (reopenedAt == null)
     * - Trong vòng 1 giờ tính từ thời điểm mã ban đầu được tạo (startedAt)
     * Lưu ý: SessionService kiểm tra thêm điều kiện thời điểm hiện tại phải nằm trong thời gian buổi học.
     */
    public boolean canReopen() {
        if (this.status != SessionStatus.EXPIRED) return false;
        if (this.reopenedAt != null) return false;
        Instant createdRef = this.startedAt != null ? this.startedAt : this.originalExpiredAt;
        if (createdRef == null) return false;
        return Instant.now().isBefore(createdRef.plus(1, ChronoUnit.HOURS));
    }

    public boolean isReopened() {
        return this.status == SessionStatus.REOPENED;
    }

    /** Returns true if the session is active (or reopened) and the QR code has not expired. */
    public boolean isActiveAndValid() {
        return (this.status == SessionStatus.ACTIVE || this.status == SessionStatus.REOPENED)
                && this.qrExpiresAt != null
                && this.qrExpiresAt.isAfter(Instant.now());
    }
}
