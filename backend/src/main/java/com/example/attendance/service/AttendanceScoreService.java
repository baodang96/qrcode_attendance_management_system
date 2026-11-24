package com.example.attendance.service;

import com.example.attendance.dto.*;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class AttendanceScoreService {

    private final AttendanceScoreConfigRepository configRepository;
    private final AttendanceScoreRepository scoreRepository;
    private final CourseRepository courseRepository;
    private final ClassSessionRepository sessionRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final UserRepository userRepository;

    public AttendanceScoreService(AttendanceScoreConfigRepository configRepository,
                                  AttendanceScoreRepository scoreRepository,
                                  CourseRepository courseRepository,
                                  ClassSessionRepository sessionRepository,
                                  StudentEnrollmentRepository enrollmentRepository,
                                  AttendanceRecordRepository attendanceRecordRepository,
                                  UserRepository userRepository) {
        this.configRepository = configRepository;
        this.scoreRepository = scoreRepository;
        this.courseRepository = courseRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.userRepository = userRepository;
    }

    private Long parseLong(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private User resolveStudent(String studentId) {
        Long stdId = parseLong(studentId);
        return (stdId != null ? userRepository.findById(stdId) : Optional.<User>empty())
                .or(() -> userRepository.findByStudentCode(studentId))
                .or(() -> userRepository.findByEmail(studentId))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
    }

    /**
     * Get score config for a class group / course. If not existing, return a default disabled config object.
     */
    public ScoreConfigResponse getConfig(String classGroupId) {
        Long cid = parseLong(classGroupId);
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        AttendanceScoreConfig config = configRepository.findByCourseId(cid)
                .orElseGet(() -> new AttendanceScoreConfig(course));

        return toConfigResponse(config);
    }

    /**
     * Save or update score config for a class group / course.
     */
    @Transactional
    public ScoreConfigResponse saveOrUpdateConfig(String classGroupId, ScoreConfigRequest request) {
        Long cid = parseLong(classGroupId);
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể thay đổi cấu hình điểm!");
        }

        AttendanceScoreConfig config = configRepository.findByCourseId(cid)
                .orElseGet(() -> new AttendanceScoreConfig(course));

        config.setEnabled(request.getEnabled());
        if (request.getDefaultScore() != null) config.setDefaultScore(request.getDefaultScore());
        if (request.getAbsentPenalty() != null) config.setAbsentPenalty(request.getAbsentPenalty());
        if (request.getLatePenalty() != null) config.setLatePenalty(request.getLatePenalty());

        config = configRepository.save(config);

        // If enabled, trigger automatic score calculation for all sessions in this course
        if (Boolean.TRUE.equals(config.getEnabled())) {
            calculateScoresForClassGroupInternal(course.getId(), config);
        }

        return toConfigResponse(config);
    }

    /**
     * Calculate scores for all sessions in a course.
     */
    @Transactional
    public void calculateScoresForClassGroup(String classGroupId) {
        Long cid = parseLong(classGroupId);
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        AttendanceScoreConfig config = configRepository.findByCourseId(cid)
                .orElseThrow(() -> new ResourceNotFoundException("Scoring configuration not set for course: " + classGroupId));

        calculateScoresForClassGroupInternal(cid, config);
    }

    private void calculateScoresForClassGroupInternal(Long courseId, AttendanceScoreConfig config) {
        List<ClassSession> sessions = sessionRepository.findByCourseId(courseId);
        for (ClassSession session : sessions) {
            calculateScoresForSessionInternal(session, config);
        }
    }

    /**
     * Calculate scores for a single session based on attendance records and scoring config.
     */
    @Transactional
    public void calculateScoresForSession(String sessionId) {
        Long sid = parseLong(sessionId);
        if (sid == null) return;
        ClassSession session = sessionRepository.findById(sid)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(session.getCourse().getId());
        if (configOpt.isEmpty() || Boolean.FALSE.equals(configOpt.get().getEnabled())) {
            return;
        }

        calculateScoresForSessionInternal(session, configOpt.get());
    }

    private void calculateScoresForSessionInternal(ClassSession session, AttendanceScoreConfig config) {
        Long courseId = session.getCourse().getId();
        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(courseId);
        List<AttendanceRecord> records = attendanceRecordRepository.findBySessionId(session.getId());

        Map<Long, AttendanceRecord> studentRecordMap = records.stream()
                .collect(Collectors.toMap(r -> r.getStudent().getId(), r -> r, (r1, r2) -> r1));

        for (StudentEnrollment enrollment : enrollments) {
            User student = enrollment.getStudent();
            AttendanceRecord record = studentRecordMap.get(student.getId());

            Optional<AttendanceScore> existingScoreOpt = scoreRepository.findBySessionIdAndStudentId(session.getId(), student.getId());
            if (existingScoreOpt.isPresent() && existingScoreOpt.get().getAdjustedBy() != null) {
                continue;
            }

            double score;
            String reason;

            if (record == null || record.getVerificationStatus() == VerificationStatus.ABSENT) {
                score = -config.getAbsentPenalty();
                reason = "Vắng mặt (-" + config.getAbsentPenalty() + ")";
            } else if (record.getVerificationStatus() == VerificationStatus.VERIFIED) {
                score = 0.0;
                reason = "Có mặt đúng giờ";
            } else if (record.getVerificationStatus() == VerificationStatus.LATE) {
                score = -config.getLatePenalty();
                reason = "Đi học muộn (-" + config.getLatePenalty() + ")";
            } else if (record.getVerificationStatus() == VerificationStatus.EXCUSED) {
                score = 0.0;
                reason = "Vắng có phép (0 điểm trừ)";
            } else {
                score = -config.getAbsentPenalty();
                reason = "Không hợp lệ / Từ chối (-" + config.getAbsentPenalty() + ")";
            }

            final double finalScore = score;
            final String finalReason = reason;
            AttendanceScore attendanceScore = existingScoreOpt.orElseGet(() -> new AttendanceScore(session, student, finalScore, finalReason));
            attendanceScore.setScore(finalScore);
            attendanceScore.setReason(finalReason);
            scoreRepository.save(attendanceScore);
        }
    }

    /**
     * Manually adjust a student's score for a session.
     */
    @Transactional
    public AttendanceScoreResponse adjustScore(String sessionId, String studentId, AdjustScoreRequest request, String lecturerId) {
        Long sid = parseLong(sessionId);
        ClassSession session = (sid != null)
                ? sessionRepository.findById(sid).orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId))
                : null;
        if (session == null) {
            throw new ResourceNotFoundException("Session not found: " + sessionId);
        }
        if (!session.getCourse().calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể điều chỉnh điểm!");
        }

        if (request.getReason() == null || request.getReason().trim().isEmpty()) {
            throw new IllegalArgumentException("Lý do điều chỉnh điểm là bắt buộc");
        }

        User student = resolveStudent(studentId);
        Long lecId = parseLong(lecturerId);
        User lecturer = (lecId != null) ? userRepository.findById(lecId).orElse(null) : null;

        AttendanceScore score = scoreRepository.findBySessionIdAndStudentId(session.getId(), student.getId())
                .orElseGet(() -> new AttendanceScore(session, student, request.getScore(), request.getReason().trim()));

        score.setScore(request.getScore());
        score.setReason(request.getReason().trim());
        score.setAdjustedBy(lecturer);

        score = scoreRepository.save(score);
        return toScoreResponse(score);
    }

    /**
     * Get scores for all students in a course across all sessions.
     */
    public List<StudentScoreSummary> getScoresForClassGroup(String classGroupId) {
        Long cid = parseLong(classGroupId);
        if (cid == null) return Collections.emptyList();

        AttendanceScoreConfig config = configRepository.findByCourseId(cid).orElse(null);
        double defaultScore = (config != null && config.getDefaultScore() != null) ? config.getDefaultScore() : 10.0;

        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(cid);
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid);
        List<AttendanceScore> allScores = scoreRepository.findBySession_Course_Id(cid);

        Map<Long, List<AttendanceScore>> studentScoresMap = allScores.stream()
                .collect(Collectors.groupingBy(s -> s.getStudent().getId()));

        List<StudentScoreSummary> summaries = new ArrayList<>();

        for (StudentEnrollment enrollment : enrollments) {
            User student = enrollment.getStudent();
            List<AttendanceScore> studentScores = studentScoresMap.getOrDefault(student.getId(), Collections.emptyList());

            Map<Long, AttendanceScore> sessionToScoreMap = studentScores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

            List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
            double totalAdjustments = 0.0;
            int sessionIndex = 1;

            for (ClassSession session : sessions) {
                AttendanceScore scoreObj = sessionToScoreMap.get(session.getId());
                AttendanceScoreResponse resp;
                if (scoreObj != null) {
                    resp = toScoreResponse(scoreObj);
                    totalAdjustments += scoreObj.getScore();
                } else {
                    resp = new AttendanceScoreResponse();
                    resp.setSessionId(String.valueOf(session.getId()));
                    resp.setStudentId(String.valueOf(student.getId()));
                    resp.setStudentName(student.getName());
                    resp.setStudentEmail(student.getEmail());
                    resp.setScore(0.0);
                    resp.setReason("Chưa có điểm");
                    resp.setIsManuallyAdjusted(false);
                }
                int displaySessionNum = (session.getLesson() != null && session.getLesson().getLessonOrder() != null)
                        ? session.getLesson().getLessonOrder()
                        : sessionIndex;
                resp.setSessionNumber(displaySessionNum);
                if (session.getStartedAt() != null) {
                    resp.setSessionStartedAt(session.getStartedAt());
                }
                sessionResponses.add(resp);
                sessionIndex++;
            }

            double totalScore = Math.max(0.0, Math.min(10.0, defaultScore + totalAdjustments));
            totalScore = Math.round(totalScore * 100.0) / 100.0;

            StudentScoreSummary summary = new StudentScoreSummary();
            summary.setStudentId(String.valueOf(student.getId()));
            summary.setStudentName(student.getName());
            summary.setStudentEmail(student.getEmail());
            summary.setSessionScores(sessionResponses);
            summary.setTotalScore(totalScore);
            summary.setAverageScore(totalScore);

            summaries.add(summary);
        }

        return summaries;
    }

    /**
     * Get scores for a specific student in a course.
     */
    public StudentScoreSummary getScoresForStudentInClass(String studentId, String classGroupId) {
        User student = resolveStudent(studentId);
        Long cid = parseLong(classGroupId);
        if (cid == null) return new StudentScoreSummary();

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(cid);
        double defaultScore = configOpt.map(AttendanceScoreConfig::getDefaultScore).orElse(10.0);

        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid);
        List<AttendanceScore> studentScores = scoreRepository.findByStudentIdAndSession_Course_Id(student.getId(), cid);

        Map<Long, AttendanceScore> sessionToScoreMap = studentScores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

        List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
        double totalAdjustments = 0.0;
        int sessionIndex = 1;

        for (ClassSession session : sessions) {
            AttendanceScore scoreObj = sessionToScoreMap.get(session.getId());
            AttendanceScoreResponse resp;
            if (scoreObj != null) {
                resp = toScoreResponse(scoreObj);
                totalAdjustments += scoreObj.getScore();
            } else {
                resp = new AttendanceScoreResponse();
                resp.setSessionId(String.valueOf(session.getId()));
                resp.setStudentId(String.valueOf(student.getId()));
                resp.setStudentName(student.getName());
                resp.setStudentEmail(student.getEmail());
                resp.setScore(0.0);
                resp.setReason("Chưa có điểm");
                resp.setIsManuallyAdjusted(false);
            }
            int displaySessionNum = (session.getLesson() != null && session.getLesson().getLessonOrder() != null)
                    ? session.getLesson().getLessonOrder()
                    : sessionIndex;
            resp.setSessionNumber(displaySessionNum);
            if (session.getStartedAt() != null) {
                resp.setSessionStartedAt(session.getStartedAt());
            }
            sessionResponses.add(resp);
            sessionIndex++;
        }

        double totalScore = Math.max(0.0, Math.min(10.0, defaultScore + totalAdjustments));
        totalScore = Math.round(totalScore * 100.0) / 100.0;

        StudentScoreSummary summary = new StudentScoreSummary();
        summary.setStudentId(String.valueOf(student.getId()));
        summary.setStudentName(student.getName());
        summary.setStudentEmail(student.getEmail());
        summary.setSessionScores(sessionResponses);
        summary.setTotalScore(totalScore);
        summary.setAverageScore(totalScore);

        return summary;
    }

    /**
     * Get aggregated score statistics for an entire course.
     */
    public ClassScoreStatistics getClassStatistics(String classGroupId) {
        Long cid = parseLong(classGroupId);
        Course course = (cid != null)
                ? courseRepository.findById(cid).orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId))
                : null;
        if (course == null) {
            throw new ResourceNotFoundException("Course not found: " + classGroupId);
        }

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(cid);
        boolean enabled = configOpt.map(AttendanceScoreConfig::getEnabled).orElse(false);

        List<StudentScoreSummary> studentSummaries = getScoresForClassGroup(classGroupId);
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(cid);

        double classAvgScore = studentSummaries.stream()
                .mapToDouble(s -> s.getTotalScore() != null ? s.getTotalScore() : s.getAverageScore())
                .average()
                .orElse(0.0);
        classAvgScore = Math.round(classAvgScore * 100.0) / 100.0;

        java.util.concurrent.atomic.AtomicInteger statIndex = new java.util.concurrent.atomic.AtomicInteger(1);
        List<ClassScoreStatistics.SessionScoreStat> sessionStats = sessions.stream().map(session -> {
            List<AttendanceScore> sessionScores = scoreRepository.findBySessionId(session.getId());
            double sessionAvg = sessionScores.stream()
                    .mapToDouble(AttendanceScore::getScore)
                    .average()
                    .orElse(0.0);
            sessionAvg = Math.round(sessionAvg * 100.0) / 100.0;

            ClassScoreStatistics.SessionScoreStat stat = new ClassScoreStatistics.SessionScoreStat();
            int idx = statIndex.getAndIncrement();
            stat.setSessionNumber((session.getLesson() != null && session.getLesson().getLessonOrder() != null)
                    ? session.getLesson().getLessonOrder()
                    : idx);
            stat.setSessionId(String.valueOf(session.getId()));
            stat.setStartedAt(session.getStartedAt() != null ? session.getStartedAt().toString() : "");
            stat.setAverageScore(sessionAvg);
            stat.setTotalStudents(sessionScores.size());
            return stat;
        }).collect(Collectors.toList());

        ClassScoreStatistics stats = new ClassScoreStatistics();
        stats.setClassGroupId(String.valueOf(course.getId()));
        stats.setClassGroupName(course.getName());
        stats.setCourseName(course.getSubject() != null ? course.getSubject().getName() : "");
        stats.setScoringEnabled(enabled);
        stats.setOverallAverageScore(classAvgScore);
        stats.setSessionStatistics(sessionStats);

        return stats;
    }

    private ScoreConfigResponse toConfigResponse(AttendanceScoreConfig config) {
        ScoreConfigResponse resp = new ScoreConfigResponse();
        resp.setId(config.getId() != null ? config.getId().toString() : null);
        resp.setClassGroupId(config.getCourse() != null && config.getCourse().getId() != null ? config.getCourse().getId().toString() : null);
        resp.setEnabled(config.getEnabled());
        resp.setDefaultScore(config.getDefaultScore());
        resp.setAbsentPenalty(config.getAbsentPenalty());
        resp.setLatePenalty(config.getLatePenalty());
        return resp;
    }

    private AttendanceScoreResponse toScoreResponse(AttendanceScore score) {
        AttendanceScoreResponse resp = new AttendanceScoreResponse();
        resp.setId(score.getId() != null ? score.getId().toString() : null);
        resp.setSessionId(score.getSession() != null && score.getSession().getId() != null ? score.getSession().getId().toString() : null);
        resp.setStudentId(score.getStudent() != null && score.getStudent().getId() != null ? score.getStudent().getId().toString() : null);
        resp.setStudentName(score.getStudent() != null ? score.getStudent().getName() : "");
        resp.setStudentEmail(score.getStudent() != null ? score.getStudent().getEmail() : "");
        resp.setScore(score.getScore());
        resp.setReason(score.getReason());
        resp.setIsManuallyAdjusted(score.getAdjustedBy() != null);
        if (score.getAdjustedBy() != null) {
            resp.setAdjustedByName(score.getAdjustedBy().getName());
        }
        if (score.getSession() != null && score.getSession().getStartedAt() != null) {
            resp.setSessionStartedAt(score.getSession().getStartedAt());
        }
        return resp;
    }
}
