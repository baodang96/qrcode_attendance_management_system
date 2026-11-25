package com.example.attendance;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Lớp khởi chạy chính của ứng dụng Backend Hệ thống quản lý điểm danh bằng mã QR.
 * Kích hoạt cơ chế tự động cấu hình của Spring Boot và bộ lập lịch tác vụ định kỳ (@EnableScheduling).
 *
 * @author baodang96
 */
@SpringBootApplication
@EnableScheduling
public class AttendanceApplication {

    /**
     * Phương thức điểm vào (entry point) chính của chương trình Java.
     * Nhận mảng đối số dòng lệnh truyền vào khi chạy ứng dụng và gọi SpringApplication.run
     * để khởi tạo IoC Container, nạp toàn bộ cấu hình, kết nối cơ sở dữ liệu và bật máy chủ web nhúng.
     *
     * @param args Mảng các tham số dòng lệnh truyền vào lúc khởi chạy ứng dụng
     * @author baodang96
     */
    public static void main(String[] args) {
        SpringApplication.run(AttendanceApplication.class, args);
    }
}
