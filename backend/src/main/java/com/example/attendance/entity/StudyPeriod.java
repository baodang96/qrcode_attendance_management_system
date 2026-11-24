package com.example.attendance.entity;

import jakarta.persistence.*;
import java.time.LocalTime;

/**
 * Bảng khung giờ các tiết học chuẩn (Tiết 1 -> Tiết 16) theo quy định của trường.
 * - Sáng: Tiết 1..6 (06:30 - 11:40)
 * - Chiều: Tiết 7..12 (12:30 - 17:40)
 * - Tối: Tiết 13..16 (18:00 - 21:30)
 */
@Entity
@Table(name = "study_periods")
public class StudyPeriod {

    @Id
    @Column(name = "period_number", nullable = false)
    private Integer periodNumber;

    @Column(name = "shift", nullable = false, length = 20)
    private String shift; // SANG, CHIEU, TOI

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime;

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime;

    public StudyPeriod() {}

    public StudyPeriod(Integer periodNumber, String shift, LocalTime startTime, LocalTime endTime) {
        this.periodNumber = periodNumber;
        this.shift = shift;
        this.startTime = startTime;
        this.endTime = endTime;
    }

    public Integer getPeriodNumber() { return periodNumber; }
    public void setPeriodNumber(Integer periodNumber) { this.periodNumber = periodNumber; }

    public String getShift() { return shift; }
    public void setShift(String shift) { this.shift = shift; }

    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }

    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
}
