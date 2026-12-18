package com.example.attendance.config;

/**
 * Hằng số tập trung tên các vùng nhớ đệm (Cache) trong Redis / Spring Cache.
 */
public final class CacheNames {

    private CacheNames() {}

    /** Báo cáo chuyên cần chi tiết theo lớp học phần (ReportService.getReportForClassGroup) */
    public static final String CLASS_REPORTS = "classReports";

    /** Danh sách báo cáo chuyên cần theo giảng viên (ReportService.getReportsForLecturer) */
    public static final String LECTURER_REPORTS = "lecturerReports";

    /** Danh sách toàn bộ báo cáo chuyên cần toàn hệ thống (ReportService.getAllReports) */
    public static final String ALL_REPORTS = "allReports";

    /** Dự báo nguy cơ cấm thi bằng AI theo lớp học phần (AiAnalyticsService.getCourseRiskPredictions) */
    public static final String AI_COURSE_RISK = "aiCourseRisk";

    /** Thông số đánh giá chất lượng mô hình AI (AiAnalyticsService.getModelsMetrics) */
    public static final String AI_MODELS_METRICS = "aiModelsMetrics";

    /** Lịch các buổi học theo lớp học phần (CourseLessonService.getLessonsForCourse) */
    public static final String COURSE_LESSONS = "courseLessons";

    /** Danh mục khung giờ 16 tiết học chuẩn (CourseLessonService.getAllStudyPeriods) */
    public static final String STUDY_PERIODS = "studyPeriods";

    /** Danh mục học kỳ hệ thống (SemesterService) */
    public static final String SEMESTERS = "semesters";
}
