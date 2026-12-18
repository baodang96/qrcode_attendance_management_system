package com.example.attendance.messaging;

import java.time.Instant;

/**
 * Sự kiện miền được phát lên RabbitMQ ({@code attendance.recorded}) ngay sau khi bản ghi điểm danh
 * của sinh viên được lưu thành công vào PostgreSQL, để các worker xử lý bất đồng bộ:
 * chấm điểm gian lận AI, tính toán lại điểm chuyên cần và xóa cache báo cáo liên quan.
 */
public record AttendanceRecordedEvent(
        Long recordId,
        Long sessionId,
        Long courseId,
        Long studentId,
        boolean usedPin,
        Instant occurredAt
) {}
