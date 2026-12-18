package com.example.attendance.service;

import com.example.attendance.config.CacheNames;
import org.junit.jupiter.api.Test;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;

import static org.assertj.core.api.Assertions.assertThat;

class CacheInvalidationServiceTest {

    @Test
    void evictCourseAttendanceCaches_clearsReportAndAiRiskEntries() {
        ConcurrentMapCacheManager cacheManager = new ConcurrentMapCacheManager(
                CacheNames.CLASS_REPORTS,
                CacheNames.LECTURER_REPORTS,
                CacheNames.ALL_REPORTS,
                CacheNames.AI_COURSE_RISK,
                CacheNames.COURSE_LESSONS,
                CacheNames.SEMESTERS
        );
        cacheManager.getCache(CacheNames.CLASS_REPORTS).put("55", "report-55");
        cacheManager.getCache(CacheNames.CLASS_REPORTS).put("99", "report-99");
        cacheManager.getCache(CacheNames.AI_COURSE_RISK).put(55L, "risk-55");
        cacheManager.getCache(CacheNames.LECTURER_REPORTS).put("7", "lec-7");
        cacheManager.getCache(CacheNames.ALL_REPORTS).put("all", "all-reports");

        CacheInvalidationService service = new CacheInvalidationService(cacheManager);
        service.evictCourseAttendanceCaches(55L);

        assertThat(cacheManager.getCache(CacheNames.CLASS_REPORTS).get("55")).isNull();
        assertThat(cacheManager.getCache(CacheNames.CLASS_REPORTS).get("99")).isNotNull();
        assertThat(cacheManager.getCache(CacheNames.AI_COURSE_RISK).get(55L)).isNull();
        assertThat(cacheManager.getCache(CacheNames.LECTURER_REPORTS).get("7")).isNull();
        assertThat(cacheManager.getCache(CacheNames.ALL_REPORTS).get("all")).isNull();
    }

    @Test
    void evictCourseLessonAndSemesterCaches_evictsTargetedKeys() {
        ConcurrentMapCacheManager cacheManager = new ConcurrentMapCacheManager(
                CacheNames.COURSE_LESSONS,
                CacheNames.SEMESTERS
        );
        cacheManager.getCache(CacheNames.COURSE_LESSONS).put(55L, "lessons-55");
        cacheManager.getCache(CacheNames.SEMESTERS).put("all", "semesters");

        CacheInvalidationService service = new CacheInvalidationService(cacheManager);
        service.evictCourseLessonCaches(55L);
        service.evictSemesterCaches();

        assertThat(cacheManager.getCache(CacheNames.COURSE_LESSONS).get(55L)).isNull();
        assertThat(cacheManager.getCache(CacheNames.SEMESTERS).get("all")).isNull();
    }
}
