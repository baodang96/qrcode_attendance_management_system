package com.example.attendance.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

/**
 * Quan hệ Many-to-Many giữa Announcement và Course.
 */
@Entity
@Table(name = "announcement_courses", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"announcement_id", "course_id"})
})
public class AnnouncementCourse {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "announcement_id", nullable = false)
    @JsonIgnore
    private Announcement announcement;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    public AnnouncementCourse() {}

    public AnnouncementCourse(Announcement announcement, Course course) {
        this.announcement = announcement;
        this.course = course;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Announcement getAnnouncement() { return announcement; }
    public void setAnnouncement(Announcement announcement) { this.announcement = announcement; }

    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }
}
