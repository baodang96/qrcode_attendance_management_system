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
    private final ClassGroupRepository classGroupRepository;
    private final ClassSessionRepository sessionRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository attendanceRecordRepository;
    private final UserRepository userRepository;

    public AttendanceScoreService(AttendanceScoreConfigRepository configRepository,
                                  AttendanceScoreRepository scoreRepository,
                                  ClassGroupRepository classGroupRepository,
                                  ClassSessionRepository sessionRepository,
                                  StudentEnrollmentRepository enrollmentRepository,
                                  AttendanceRecordRepository attendanceRecordRepository,
                                  UserRepository userRepository) {
        this.configRepository = configRepository;
        this.scoreRepository = scoreRepository;
        this.classGroupRepository = classGroupRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.attendanceRecordRepository = attendanceRecordRepository;
        this.userRepository = userRepository;
    }

    /**
     * Get score config for a class group. If not existing, return a default disabled config object.
     */
    public ScoreConfigResponse getConfig(String classGroupId) {
        ClassGroup classGroup = classGroupRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + classGroupId));

        AttendanceScoreConfig config = configRepository.findByClassGroupId(classGroupId)
                .orElseGet(() -> new AttendanceScoreConfig(classGroup));

        return toConfigResponse(config);
    }

    /**
     * Save or update score config for a class group.
     */
    @Transactional
    public ScoreConfigResponse saveOrUpdateConfig(String classGroupId, ScoreConfigRequest request) {
        ClassGroup classGroup = classGroupRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + classGroupId));

        AttendanceScoreConfig config = configRepository.findByClassGroupId(classGroupId)
                .orElseGet(() -> new AttendanceScoreConfig(classGroup));

        config.setEnabled(request.getEnabled());
        if (request.getDefaultScore() != null) config.setDefaultScore(request.getDefaultScore());
        if (request.getAbsentExcusedPenalty() != null) config.setAbsentExcusedPenalty(request.getAbsentExcusedPenalty());
        if (request.getAbsentUnexcusedPenalty() != null) config.setAbsentUnexcusedPenalty(request.getAbsentUnexcusedPenalty());
        if (request.getBonusScore() != null) config.setBonusScore(request.getBonusScore());

        config = configRepository.save(config);

        // If enabled, trigger automatic score calculation for all sessions in this class group
        if (Boolean.TRUE.equals(config.getEnabled())) {
            calculateScoresForClassGroupInternal(classGroup.getId(), config);
        }

        return toConfigResponse(config);
    }

    /**
     * Calculate scores for all sessions in a class group.
     */
    @Transactional
    public void calculateScoresForClassGroup(String classGroupId) {
        ClassGroup classGroup = classGroupRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + classGroupId));

        AttendanceScoreConfig config = configRepository.findByClassGroupId(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Scoring configuration not set for class group: " + classGroupId));

        calculateScoresForClassGroupInternal(classGroupId, config);
    }

    private void calculateScoresForClassGroupInternal(String classGroupId, AttendanceScoreConfig config) {
        List<ClassSession> sessions = sessionRepository.findByClassGroupIdOrderByStartedAtDesc(classGroupId);
        for (ClassSession session : sessions) {
            calculateScoresForSessionInternal(session, config);
        }
    }

    /**
     * Calculate scores for a specific session based on attendance records and config rules.
     */
    @Transactional
    public void calculateScoresForSession(String sessionId) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByClassGroupId(session.getClassGroup().getId());
        if (configOpt.isPresent() && Boolean.TRUE.equals(configOpt.get().getEnabled())) {
            calculateScoresForSessionInternal(session, configOpt.get());
        }
    }

    private void calculateScoresForSessionInternal(ClassSession session, AttendanceScoreConfig config) {
        if (!Boolean.TRUE.equals(config.getEnabled())) return;

        List<StudentEnrollment> enrollments = enrollmentRepository.findByClassGroupId(session.getClassGroup().getId());
        List<AttendanceRecord> records = attendanceRecordRepository.findBySessionId(session.getId());
        Map<String, AttendanceRecord> recordMap = records.stream()
                .collect(Collectors.toMap(r -> r.getStudent().getId(), r -> r, (r1, r2) -> r1));

        for (StudentEnrollment enrollment : enrollments) {
            User student = enrollment.getStudent();
            Optional<AttendanceScore> existingScoreOpt = scoreRepository.findBySessionIdAndStudentId(session.getId(), student.getId());

            // If score was manually adjusted by lecturer, preserve manual adjustment unless re-calculation explicitly requested
            if (existingScoreOpt.isPresent() && existingScoreOpt.get().getAdjustedBy() != null) {
                continue;
            }

            AttendanceRecord record = recordMap.get(student.getId());
            double score = config.getDefaultScore();
            String reason = "";

            if (record == null) {
                // No record -> Absent unexcused
                score = Math.max(0, config.getDefaultScore() - config.getAbsentUnexcusedPenalty());
                reason = "Vắng không phép (-" + config.getAbsentUnexcusedPenalty() + ")";
            } else if (record.getVerificationStatus() == VerificationStatus.VERIFIED) {
                // Present -> Default + bonus
                double bonus = config.getBonusScore() != null ? config.getBonusScore() : 0.0;
                score = config.getDefaultScore() + bonus;
                reason = bonus > 0 ? "Có mặt (+ " + bonus + " điểm cộng)" : "Có mặt (Đạt điểm mặc định)";
            } else if (record.getVerificationStatus() == VerificationStatus.EXCUSED) {
                // Absent excused
                score = Math.max(0, config.getDefaultScore() - config.getAbsentExcusedPenalty());
                reason = "Vắng có phép (-" + config.getAbsentExcusedPenalty() + ")";
            } else {
                // REJECTED / DUPLICATE treated as absent unexcused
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
     * Get scores for all students in a class group across all sessions.
     */
    public List<StudentScoreSummary> getScoresForClassGroup(String classGroupId) {
        List<StudentEnrollment> enrollments = enrollmentRepository.findByClassGroupId(classGroupId);
        List<ClassSession> sessions = sessionRepository.findByClassGroupIdOrderByStartedAtDesc(classGroupId);
        List<AttendanceScore> allScores = scoreRepository.findBySession_ClassGroup_Id(classGroupId);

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
     * Get scores for a specific student in a class group.
     */
    public StudentScoreSummary getScoresForStudentInClass(String studentId, String classGroupId) {
        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + studentId));
        List<ClassSession> sessions = sessionRepository.findByClassGroupIdOrderByStartedAtDesc(classGroupId);
        List<AttendanceScore> scores = scoreRepository.findByStudentIdAndSession_ClassGroup_Id(studentId, classGroupId);

        Map<String, AttendanceScore> scoreMap = scores.stream()
                .collect(Collectors.toMap(s -> s.getSession().getId(), s -> s, (s1, s2) -> s1));

        List<AttendanceScoreResponse> sessionResponses = new ArrayList<>();
        double totalScore = 0.0;
        int count = 0;

        for (ClassSession session : sessions) {
            AttendanceScore scoreObj = scoreMap.get(session.getId());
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
     * Get class statistics (session average scores + overall average score).
     */
    public ClassScoreStatistics getClassStatistics(String classGroupId) {
        ClassGroup classGroup = classGroupRepository.findById(classGroupId)
                .orElseThrow(() -> new ResourceNotFoundException("Class group not found: " + classGroupId));

        Optional<AttendanceScoreConfig> configOpt = configRepository.findByClassGroupId(classGroupId);
        boolean enabled = configOpt.map(AttendanceScoreConfig::getEnabled).orElse(false);

        List<ClassSession> sessions = sessionRepository.findByClassGroupIdOrderByStartedAtDesc(classGroupId);
        List<AttendanceScore> allScores = scoreRepository.findBySession_ClassGroup_Id(classGroupId);

        Map<String, List<AttendanceScore>> sessionScoresMap = allScores.stream()
                .collect(Collectors.groupingBy(s -> s.getSession().getId()));

        List<ClassScoreStatistics.SessionScoreStat> sessionStats = new ArrayList<>();
        double totalAllSessionAvg = 0.0;
        int activeSessionCount = 0;

        for (ClassSession session : sessions) {
            List<AttendanceScore> sessionScores = sessionScoresMap.getOrDefault(session.getId(), Collections.emptyList());
            double sum = sessionScores.stream().mapToDouble(AttendanceScore::getScore).sum();
            double avg = !sessionScores.isEmpty() ? (sum / sessionScores.size()) : 0.0;
            avg = Math.round(avg * 100.0) / 100.0;

            ClassScoreStatistics.SessionScoreStat stat = new ClassScoreStatistics.SessionScoreStat();
            stat.setSessionId(session.getId());
            stat.setStartedAt(session.getStartedAt().toString());
            stat.setAverageScore(avg);
            stat.setTotalStudents(sessionScores.size());

            sessionStats.add(stat);

            if (!sessionScores.isEmpty()) {
                totalAllSessionAvg += avg;
                activeSessionCount++;
            }
        }

        double overallAvg = activeSessionCount > 0 ? (totalAllSessionAvg / activeSessionCount) : 0.0;
        overallAvg = Math.round(overallAvg * 100.0) / 100.0;

        ClassScoreStatistics statistics = new ClassScoreStatistics();
        statistics.setClassGroupId(classGroup.getId());
        statistics.setClassGroupName(classGroup.getName());
        statistics.setCourseName(classGroup.getCourse().getName());
        statistics.setScoringEnabled(enabled);
        statistics.setOverallAverageScore(overallAvg);
        statistics.setSessionStatistics(sessionStats);

        return statistics;
    }

    private ScoreConfigResponse toConfigResponse(AttendanceScoreConfig config) {
        ScoreConfigResponse resp = new ScoreConfigResponse();
        resp.setId(config.getId());
        resp.setClassGroupId(config.getClassGroup().getId());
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
        resp.setAdjustedByName(score.getAdjustedBy() != null ? score.getAdjustedBy().getName() : null);
        resp.setUpdatedAt(score.getUpdatedAt());
        return resp;
    }
}
