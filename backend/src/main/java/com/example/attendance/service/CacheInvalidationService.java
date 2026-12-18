package com.example.attendance.service;

import com.example.attendance.config.CacheNames;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.stereotype.Service;

/**
 * Dịch vụ tập trung xóa cache (Cache Eviction) khi dữ liệu nguồn thay đổi:
 * - Khi có điểm danh mới, cập nhật điểm danh, điều chỉnh điểm chuyên cần hoặc đóng/mở phiên -> xóa cache báo cáo & dự báo AI.
 * - Khi thay đổi lịch buổi học -> xóa cache lịch học của lớp.
 * - Khi tạo/cập nhật học kỳ -> xóa cache danh sách học kỳ.
 */
@Service
public class CacheInvalidationService {

    private static final Logger log = LoggerFactory.getLogger(CacheInvalidationService.class);

    private final CacheManager cacheManager;

    @Autowired
    public CacheInvalidationService(@Autowired(required = false) CacheManager cacheManager) {
        this.cacheManager = cacheManager;
    }

    /**
     * Xóa các cache báo cáo chuyên cần và dự báo nguy cơ cấm thi AI liên quan đến một lớp học phần.
     */
    public void evictCourseAttendanceCaches(Long courseId) {
        if (cacheManager == null) return;
        if (courseId != null) {
            evictKey(CacheNames.CLASS_REPORTS, String.valueOf(courseId));
            evictKey(CacheNames.AI_COURSE_RISK, courseId);
        } else {
            clearCache(CacheNames.CLASS_REPORTS);
            clearCache(CacheNames.AI_COURSE_RISK);
        }
        clearCache(CacheNames.LECTURER_REPORTS);
        clearCache(CacheNames.ALL_REPORTS);
    }

    /**
     * Xóa cache lịch các buổi học của lớp học phần khi tạo mới, dời lịch hoặc xóa buổi học.
     */
    public void evictCourseLessonCaches(Long courseId) {
        if (cacheManager == null) return;
        if (courseId != null) {
            evictKey(CacheNames.COURSE_LESSONS, courseId);
        } else {
            clearCache(CacheNames.COURSE_LESSONS);
        }
    }

    /**
     * Xóa cache danh mục học kỳ khi quản trị viên tạo mới hoặc cập nhật học kỳ.
     */
    public void evictSemesterCaches() {
        if (cacheManager == null) return;
        clearCache(CacheNames.SEMESTERS);
    }

    private void evictKey(String cacheName, Object key) {
        try {
            Cache cache = cacheManager.getCache(cacheName);
            if (cache != null) {
                cache.evict(key);
            }
        } catch (Exception ex) {
            log.warn("Failed to evict key '{}' from cache '{}': {}", key, cacheName, ex.getMessage());
        }
    }

    private void clearCache(String cacheName) {
        try {
            Cache cache = cacheManager.getCache(cacheName);
            if (cache != null) {
                cache.clear();
            }
        } catch (Exception ex) {
            log.warn("Failed to clear cache '{}': {}", cacheName, ex.getMessage());
        }
    }
}
