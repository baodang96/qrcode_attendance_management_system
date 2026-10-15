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

    /**
     * Get score config for a class group / course. If not existing, return a default disabled config object.
     */
    public ScoreConfigResponse getConfig(String classGroupId) {
        Course course = courseRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId));

        AttendanceScoreConfig config = configRepository.findByCourseId(classGroupId)
                .orElseGet(() -> new AttendanceScoreConfig(course));

        return toConfigResponse(config);
    }

    /**
     * Save or update score config for a class group / course.
     */
    @Transactional
    public ScoreConfigResponse saveOrUpdateConfig(String classGroupId, ScoreConfigRequest request) {
        Course course = courseRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId));

        if (!course.calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể thay đổi cấu hình điểm!");
        }

        AttendanceScoreConfig config = configRepository.findByCourseId(classGroupId)
                .orElseGet(() -> new AttendanceScoreConfig(course));

        config.setEnabled(request.getEnabled());
        if (request.getDefaultScore() != null) config.setDefaultScore(request.getDefaultScore());
        if (request.getAbsentExcusedPenalty() != null) config.setAbsentExcusedPenalty(request.getAbsentExcusedPenalty());
        if (request.getAbsentUnexcusedPenalty() != null) config.setAbsentUnexcusedPenalty(request.getAbsentUnexcusedPenalty());
        if (request.getBonusScore() != null) config.setBonusScore(request.getBonusScore());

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
        Course course = courseRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId));

        AttendanceScoreConfig config = configRepository.findByCourseId(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Scoring configuration not set for course: " + classGroupId));

        calculateScoresForClassGroupInternal(classGroupId, config);
    }

    private void calculateScoresForClassGroupInternal(String courseId, AttendanceScoreConfig config) {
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
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(session.getCourse().getId());
        if (configOpt.isEmpty() || Boolean.FALSE.equals(configOpt.get().getEnabled())) {
            return;
        }

        calculateScoresForSessionInternal(session, configOpt.get());
    }

    private void calculateScoresForSessionInternal(ClassSession session, AttendanceScoreConfig config) {
        String courseId = session.getCourse().getId();
        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(courseId);
        List<AttendanceRecord> records = attendanceRecordRepository.findBySessionId(session.getId());

        Map<String, AttendanceRecord> studentRecordMap = records.stream()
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

            if (record == null) {
                score = Math.max(0, config.getDefaultScore() - config.getAbsentUnexcusedPenalty());
                reason = "Vắng không phép (-" + config.getAbsentUnexcusedPenalty() + ")";
            } else if (record.getVerificationStatus() == VerificationStatus.VERIFIED) {
                score = config.getDefaultScore() + config.getBonusScore();
                reason = "Có mặt đúng giờ" + (config.getBonusScore() > 0 ? " (+" + config.getBonusScore() + " điểm thưởng)" : "");
            } else if (record.getVerificationStatus() == VerificationStatus.EXCUSED) {
                score = Math.max(0, config.getDefaultScore() - config.getAbsentExcusedPenalty());
                reason = "Vắng có phép (-" + config.getAbsentExcusedPenalty() + ")";
            } else {
                score = Math.max(0, config.getDefaultScore() - config.getAbsentUnexcusedPenalty());
                reason = "Vắng không phép / Từ chối (-" + config.getAbsentUnexcusedPenalty() + ")";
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
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));
        if (!session.getCourse().calculateIsActive()) {
            throw new IllegalArgumentException("Học phần này đã kết thúc, không thể điều chỉnh điểm!");
        }

        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
        User lecturer = userRepository.findById(lecturerId)
                .orElseThrow(() -> new ResourceNotFoundException("Lecturer not found: " + lecturerId));

        AttendanceScore score = scoreRepository.findBySessionIdAndStudentId(sessionId, studentId)
                .orElseGet(() -> new AttendanceScore(session, student, request.getScore(), request.getReason()));

        score.setScore(request.getScore());
        score.setReason(request.getReason() != null ? request.getReason() : "Giảng viên điều chỉnh thủ công");
        score.setAdjustedBy(lecturer);

        score = scoreRepository.save(score);
        return toScoreResponse(score);
    }

    /**
     * Get scores for all students in a course across all sessions.
     */
    public List<StudentScoreSummary> getScoresForClassGroup(String classGroupId) {
        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(classGroupId);
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtDesc(classGroupId);
        List<AttendanceScore> allScores = scoreRepository.findBySession_Course_Id(classGroupId);

        Map<String, List<AttendanceScore>> studentScoresMap = allScores.stream()
                .collect(Collectors.groupingBy(s -> s.getStudent().getId()));

        List<StudentScoreSummary> summaries = new ArrayList<>();

        for (StudentEnrollment enrollment : enrollments) {
            User student = enrollment.getStudent();
            List<AttendanceScore> studentScores = studentScoresMap.getOrDefault(student.getId(), Collections.emptyList());

            Map<String, AttendanceScore> sessionToScoreMap = studentScores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

            List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
            double totalScore = 0.0;
            int count = 0;

            for (ClassSession session : sessions) {
                AttendanceScore scoreObj = sessionToScoreMap.get(session.getId());
                if (scoreObj != null) {
                    sessionResponses.add(toScoreResponse(scoreObj));
                    totalScore += scoreObj.getScore();
                    count++;
                } else {
                    AttendanceScoreResponse resp = new AttendanceScoreResponse();
                    resp.setSessionId(session.getId());
                    resp.setStudentId(student.getId());
                    resp.setStudentName(student.getName());
                    resp.setStudentEmail(student.getEmail());
                    resp.setScore(0.0);
                    resp.setReason("Chưa có điểm");
                    resp.setIsManuallyAdjusted(false);
                    sessionResponses.add(resp);
                }
            }

            double avgScore = count > 0 ? (totalScore / count) : 0.0;
            avgScore = Math.round(avgScore * 100.0) / 100.0;

            StudentScoreSummary summary = new StudentScoreSummary();
            summary.setStudentId(student.getId());
            summary.setStudentName(student.getName());
            summary.setStudentEmail(student.getEmail());
            summary.setSessionScores(sessionResponses);
            summary.setAverageScore(avgScore);

            summaries.add(summary);
        }

        return summaries;
    }

    /**
     * Get scores for a specific student in a course.
     */
    public StudentScoreSummary getScoresForStudentInClass(String studentId, String classGroupId) {
        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));

        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtDesc(classGroupId);
        List<AttendanceScore> studentScores = scoreRepository.findByStudentIdAndSession_Course_Id(studentId, classGroupId);

        Map<String, AttendanceScore> sessionToScoreMap = studentScores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

        List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
        double totalScore = 0.0;
        int count = 0;

        for (ClassSession session : sessions) {
            AttendanceScore scoreObj = sessionToScoreMap.get(session.getId());
            if (scoreObj != null) {
                sessionResponses.add(toScoreResponse(scoreObj));
                totalScore += scoreObj.getScore();
                count++;
            } else {
                AttendanceScoreResponse resp = new AttendanceScoreResponse();
                resp.setSessionId(session.getId());
                resp.setStudentId(student.getId());
                resp.setStudentName(student.getName());
                resp.setStudentEmail(student.getEmail());
                resp.setScore(0.0);
                resp.setReason("Chưa có điểm");
                resp.setIsManuallyAdjusted(false);
                sessionResponses.add(resp);
            }
        }

        double avgScore = count > 0 ? (totalScore / count) : 0.0;
        avgScore = Math.round(avgScore * 100.0) / 100.0;

        StudentScoreSummary summary = new StudentScoreSummary();
        summary.setStudentId(student.getId());
        summary.setStudentName(student.getName());
        summary.setStudentEmail(student.getEmail());
        summary.setSessionScores(sessionResponses);
        summary.setAverageScore(avgScore);

        return summary;
    }

    /**
     * Get aggregated score statistics for an entire course.
     */
    public ClassScoreStatistics getClassStatistics(String classGroupId) {
        Course course = courseRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + classGroupId));

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByCourseId(classGroupId);
        boolean enabled = configOpt.map(AttendanceScoreConfig::getEnabled).orElse(false);

        List<StudentScoreSummary> studentSummaries = getScoresForClassGroup(classGroupId);
        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtDesc(classGroupId);

        double classAvgScore = studentSummaries.stream()
                .mapToDouble(StudentScoreSummary::getAverageScore)
                .average()
                .orElse(0.0);
        classAvgScore = Math.round(classAvgScore * 100.0) / 100.0;

        List<ClassScoreStatistics.SessionScoreStat> sessionStats = sessions.stream().map(session -> {
            List<AttendanceScore> sessionScores = scoreRepository.findBySessionId(session.getId());
            double sessionAvg = sessionScores.stream()
                    .mapToDouble(AttendanceScore::getScore)
                    .average()
                    .orElse(0.0);
            sessionAvg = Math.round(sessionAvg * 100.0) / 100.0;

            ClassScoreStatistics.SessionScoreStat stat = new ClassScoreStatistics.SessionScoreStat();
            stat.setSessionId(session.getId());
            stat.setStartedAt(session.getStartedAt() != null ? session.getStartedAt().toString() : "");
            stat.setAverageScore(sessionAvg);
            stat.setTotalStudents(sessionScores.size());
            return stat;
        }).collect(Collectors.toList());

        ClassScoreStatistics stats = new ClassScoreStatistics();
        stats.setClassGroupId(course.getId());
        stats.setClassGroupName(course.getName());
        stats.setCourseName(course.getSubject() != null ? course.getSubject().getName() : "");
        stats.setScoringEnabled(enabled);
        stats.setOverallAverageScore(classAvgScore);
        stats.setSessionStatistics(sessionStats);

        return stats;
    }

    private ScoreConfigResponse toConfigResponse(AttendanceScoreConfig config) {
        ScoreConfigResponse resp = new ScoreConfigResponse();
        resp.setId(config.getId());
        resp.setClassGroupId(config.getCourse().getId());
        resp.setEnabled(config.getEnabled());
        resp.setDefaultScore(config.getDefaultScore());
        resp.setAbsentExcusedPenalty(config.getAbsentExcusedPenalty());
        resp.setAbsentUnexcusedPenalty(config.getAbsentUnexcusedPenalty());
        resp.setBonusScore(config.getBonusScore());
        return resp;
    }

    private AttendanceScoreResponse toScoreResponse(AttendanceScore score) {
        AttendanceScoreResponse resp = new AttendanceScoreResponse();
        resp.setId(score.getId());
        resp.setSessionId(score.getSession().getId());
        resp.setStudentId(score.getStudent().getId());
        resp.setStudentName(score.getStudent().getName());
        resp.setStudentEmail(score.getStudent().getEmail());
        resp.setScore(score.getScore());
        resp.setReason(score.getReason());
        resp.setIsManuallyAdjusted(score.getAdjustedBy() != null);
        if (score.getAdjustedBy() != null) {
            resp.setAdjustedByName(score.getAdjustedBy().getName());
        }
        return resp;
    }
}
