package com.example.attendance.service;

import com.example.attendance.config.CacheNames;
import com.example.attendance.dto.AiAnalyticsDtos.*;
import com.example.attendance.entity.*;
import com.example.attendance.exception.ResourceNotFoundException;
import com.example.attendance.repository.*;
import com.example.attendance.util.GeoUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Core feature extraction and orchestration service for custom-trained AI models:
 * 1. Early Exam-Ban Risk Prediction (XGBoost + SHAP)
 * 2. Attendance Fraud / Anomaly Detection (Isolation Forest + XGBoost)
 */
@Service
public class AiAnalyticsService {

    private static final Logger log = LoggerFactory.getLogger(AiAnalyticsService.class);

    private final AiAnalyticsClient aiClient;
    private final CourseRepository courseRepository;
    private final ClassSessionRepository sessionRepository;
    private final StudentEnrollmentRepository enrollmentRepository;
    private final AttendanceRecordRepository recordRepository;
    private final UserRepository userRepository;

    public AiAnalyticsService(
            AiAnalyticsClient aiClient,
            CourseRepository courseRepository,
            ClassSessionRepository sessionRepository,
            StudentEnrollmentRepository enrollmentRepository,
            AttendanceRecordRepository recordRepository,
            UserRepository userRepository) {
        this.aiClient = aiClient;
        this.courseRepository = courseRepository;
        this.sessionRepository = sessionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.recordRepository = recordRepository;
        this.userRepository = userRepository;
    }

    public boolean isAiServiceHealthy() {
        return aiClient.isAvailable();
    }

    @Cacheable(value = CacheNames.AI_MODELS_METRICS, key = "'metrics'", unless = "#result == null || !Boolean.TRUE.equals(#result.get('aiServiceAvailable'))")
    public Map<String, Object> getModelsMetrics() {
        Optional<Map<String, Object>> metrics = aiClient.getModelsMetrics();
        if (metrics.isPresent()) {
            Map<String, Object> out = new LinkedHashMap<>(metrics.get());
            out.put("aiServiceAvailable", true);
            return out;
        }
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("aiServiceAvailable", false);
        fallback.put("message", "AI Analytics Service hiện chưa sẵn sàng.");
        return fallback;
    }

    /**
     * Predict early exam-ban risk for all enrolled students in a course.
     */
    @Transactional(readOnly = true)
    @Cacheable(value = CacheNames.AI_COURSE_RISK, key = "#courseId", condition = "#courseId != null", unless = "#result == null || !#result.isAiServiceAvailable()")
    public CourseRiskReportDto getCourseRiskPredictions(Long courseId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found: " + courseId));

        List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(courseId);
        List<StudentEnrollment> enrollments = enrollmentRepository.findByCourseId(courseId);

        int totalSessions = (course.getTotalSessions() != null && course.getTotalSessions() > 0)
                ? course.getTotalSessions()
                : 15;
        int sessionsHeld = sessions.size();

        CourseRiskReportDto report = new CourseRiskReportDto();
        report.setCourseId(course.getId());
        report.setCourseName(course.getName());
        report.setSubjectCode(course.getSubject() != null ? course.getSubject().getCode() : course.getCode());
        report.setSubjectName(course.getSubject() != null ? course.getSubject().getName() : course.getName());
        report.setTotalSessions(totalSessions);
        report.setSessionsHeld(sessionsHeld);

        if (enrollments.isEmpty() || sessions.isEmpty()) {
            report.setAiServiceAvailable(aiClient.isAvailable());
            return report;
        }

        List<Long> sessionIds = sessions.stream().map(ClassSession::getId).toList();
        List<AttendanceRecord> allCourseRecords = recordRepository.findBySessionIdIn(sessionIds);

        // Group records by studentId -> sessionId
        Map<Long, Map<Long, AttendanceRecord>> recordsByStudent = new HashMap<>();
        for (AttendanceRecord r : allCourseRecords) {
            recordsByStudent
                    .computeIfAbsent(r.getStudent().getId(), k -> new HashMap<>())
                    .put(r.getSession().getId(), r);
        }

        // Compute class average attendance rate & early morning session ratio
        long totalPossible = (long) enrollments.size() * sessionsHeld;
        long totalPresentInClass = allCourseRecords.stream()
                .filter(r -> r.getVerificationStatus() == VerificationStatus.VERIFIED
                        || r.getVerificationStatus() == VerificationStatus.LATE)
                .count();
        double classAvgAttRate = totalPossible > 0 ? clamp01((double) totalPresentInClass / totalPossible) : 0.85;

        long earlyMorningCount = sessions.stream()
                .filter(s -> s.getLesson() != null && s.getLesson().getStartPeriod() != null && s.getLesson().getStartPeriod() <= 2)
                .count();
        double earlyMorningRatio = clamp01((double) earlyMorningCount / sessionsHeld);

        int banThreshold = Math.max(1, (int) Math.ceil(0.20 * totalSessions));

        List<Map<String, Object>> studentPayloads = new ArrayList<>();
        Map<String, User> userByIdStr = new HashMap<>();
        Map<String, Integer> absencesByIdStr = new HashMap<>();

        for (StudentEnrollment enrollment : enrollments) {
            User student = enrollment.getStudent();
            String sidStr = String.valueOf(student.getId());
            userByIdStr.put(sidStr, student);

            Map<Long, AttendanceRecord> stMap = recordsByStudent.getOrDefault(student.getId(), Collections.emptyMap());
            StudentFeatureSummary feat = extractRiskFeatures(
                    student.getId(),
                    sessions,
                    stMap,
                    totalSessions,
                    banThreshold,
                    earlyMorningRatio,
                    classAvgAttRate
            );
            absencesByIdStr.put(sidStr, feat.totalAbsences);
            studentPayloads.add(feat.payload);
        }

        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("course_id", String.valueOf(courseId));
        requestBody.put("students", studentPayloads);

        Optional<Map<String, Object>> aiRespOpt = aiClient.predictExamBanRisk(requestBody);
        if (aiRespOpt.isEmpty()) {
            report.setAiServiceAvailable(false);
            return report;
        }

        Map<String, Object> aiResp = aiRespOpt.get();
        report.setAiServiceAvailable(true);
        report.setModelVersion(String.valueOf(aiResp.getOrDefault("model_version", "1.0.0")));

        List<RiskStudentPredictionDto> predictions = parseRiskPredictions(
                aiResp, userByIdStr, absencesByIdStr, sessionsHeld
        );
        predictions.sort(Comparator.comparingDouble(RiskStudentPredictionDto::getRiskProbability).reversed());

        int high = 0, med = 0, low = 0;
        for (RiskStudentPredictionDto p : predictions) {
            if ("HIGH".equals(p.getRiskLevel())) high++;
            else if ("MEDIUM".equals(p.getRiskLevel())) med++;
            else low++;
        }
        report.setHighRiskCount(high);
        report.setMediumRiskCount(med);
        report.setLowRiskCount(low);
        report.setPredictions(predictions);
        return report;
    }

    /**
     * Get early exam-ban risk predictions across all courses for the logged-in student.
     */
    @Transactional(readOnly = true)
    public List<StudentMyRiskItemDto> getMyRiskPredictions(String studentIdentifier) {
        User student = resolveStudent(studentIdentifier);
        List<StudentEnrollment> enrollments = enrollmentRepository.findByStudentId(student.getId());
        List<StudentMyRiskItemDto> results = new ArrayList<>();

        for (StudentEnrollment enrollment : enrollments) {
            Course course = enrollment.getCourse();
            if (course == null) continue;
            List<ClassSession> sessions = sessionRepository.findByCourseIdOrderByStartedAtAsc(course.getId());
            if (sessions.isEmpty()) continue;

            CourseRiskReportDto courseReport = getCourseRiskPredictions(course.getId());
            if (!courseReport.isAiServiceAvailable()) continue;

            String sidStr = String.valueOf(student.getId());
            courseReport.getPredictions().stream()
                    .filter(p -> sidStr.equals(p.getStudentId()))
                    .findFirst()
                    .ifPresent(p -> {
                        StudentMyRiskItemDto item = new StudentMyRiskItemDto();
                        item.setCourseId(course.getId());
                        item.setCourseName(course.getName());
                        item.setSubjectCode(courseReport.getSubjectCode());
                        item.setSubjectName(courseReport.getSubjectName());
                        item.setSessionsHeld(courseReport.getSessionsHeld());
                        item.setTotalSessions(courseReport.getTotalSessions());
                        item.setTotalAbsences(p.getTotalAbsences());
                        item.setRiskProbability(p.getRiskProbability());
                        item.setRiskPercent(p.getRiskPercent());
                        item.setRiskLevel(p.getRiskLevel());
                        item.setConfidenceLevel(p.getConfidenceLevel());
                        item.setReasons(p.getReasons());
                        results.add(item);
                    });
        }

        results.sort(Comparator.comparingDouble(StudentMyRiskItemDto::getRiskProbability).reversed());
        return results;
    }

    /**
     * Analyze all attendance records in a session for potential fraud / anomalies and persist scores.
     */
    @Transactional
    public SessionFraudReportDto analyzeSessionFraud(Long sessionId) {
        ClassSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResourceNotFoundException("Session not found: " + sessionId));

        List<AttendanceRecord> records = recordRepository.findBySessionIdOrderByScannedAtDesc(sessionId);

        SessionFraudReportDto report = new SessionFraudReportDto();
        report.setSessionId(sessionId);
        report.setTotalScanned(records.size());

        if (records.isEmpty()) {
            report.setAiServiceAvailable(aiClient.isAvailable());
            return report;
        }

        List<Map<String, Object>> recordPayloads = buildFraudPayloads(session, records);
        Map<String, Object> requestBody = new LinkedHashMap<>();
        requestBody.put("session_id", sessionId);
        requestBody.put("records", recordPayloads);

        Optional<Map<String, Object>> aiRespOpt = aiClient.predictFraudScore(requestBody);
        if (aiRespOpt.isEmpty()) {
            report.setAiServiceAvailable(false);
            return report;
        }

        Map<String, Object> aiResp = aiRespOpt.get();
        report.setAiServiceAvailable(true);
        report.setModelVersion(String.valueOf(aiResp.getOrDefault("model_version", "1.0.0")));

        Map<String, AttendanceRecord> recordById = records.stream()
                .collect(Collectors.toMap(r -> String.valueOf(r.getId()), r -> r));

        List<FraudRecordAnalysisDto> parsed = parseFraudPredictions(aiResp, recordById);
        int high = 0, susp = 0, norm = 0;

        for (FraudRecordAnalysisDto dto : parsed) {
            AttendanceRecord rec = recordById.get(String.valueOf(dto.getRecordId()));
            if (rec != null) {
                rec.setFraudScore(dto.getFraudScore());
                rec.setFraudLevel(dto.getFraudLevel());
                rec.setFraudReasons(String.join("; ", dto.getReasons()));
                recordRepository.save(rec);
            }
            if ("HIGH_RISK".equals(dto.getFraudLevel())) high++;
            else if ("SUSPICIOUS".equals(dto.getFraudLevel())) susp++;
            else norm++;
        }

        parsed.sort(Comparator.comparingDouble(FraudRecordAnalysisDto::getFraudScore).reversed());
        report.setHighRiskCount(high);
        report.setSuspiciousCount(susp);
        report.setNormalCount(norm);
        report.setRecords(parsed);
        return report;
    }

    /**
     * Non-blocking / fault-tolerant hook called right after AttendanceService saves a scan.
     * Never throws so core attendance is never disrupted if ai-service is unavailable.
     */
    public void scoreSingleRecordQuietly(AttendanceRecord record, boolean usedPinFallback) {
        try {
            if (!aiClient.isEnabled() || record == null || record.getSession() == null) return;
            ClassSession session = record.getSession();
            List<AttendanceRecord> sessionRecords = recordRepository.findBySessionId(session.getId());
            if (sessionRecords.stream().noneMatch(r -> Objects.equals(r.getId(), record.getId()))) {
                sessionRecords = new ArrayList<>(sessionRecords);
                sessionRecords.add(record);
            }

            List<Map<String, Object>> payloads = buildFraudPayloads(session, sessionRecords);
            String targetRecId = String.valueOf(record.getId());
            List<Map<String, Object>> singleList = payloads.stream()
                    .filter(p -> targetRecId.equals(String.valueOf(p.get("record_id"))))
                    .toList();
            if (singleList.isEmpty()) return;

            if (usedPinFallback) {
                singleList.get(0).put("used_pin_fallback", 1);
            }

            Map<String, Object> req = new LinkedHashMap<>();
            req.put("session_id", session.getId());
            req.put("records", singleList);

            Optional<Map<String, Object>> respOpt = aiClient.predictFraudScore(req);
            if (respOpt.isEmpty()) return;

            List<FraudRecordAnalysisDto> parsed = parseFraudPredictions(respOpt.get(), Map.of(targetRecId, record));
            if (!parsed.isEmpty()) {
                FraudRecordAnalysisDto dto = parsed.get(0);
                record.setFraudScore(dto.getFraudScore());
                record.setFraudLevel(dto.getFraudLevel());
                record.setFraudReasons(String.join("; ", dto.getReasons()));
                recordRepository.save(record);
            }
        } catch (Exception ex) {
            log.warn("Quiet fraud scoring skipped for record {}: {}", record != null ? record.getId() : null, ex.getMessage());
        }
    }

    // =========================================================================
    // Feature Extraction Helpers
    // =========================================================================

    private static class StudentFeatureSummary {
        final Map<String, Object> payload;
        final int totalAbsences;

        StudentFeatureSummary(Map<String, Object> payload, int totalAbsences) {
            this.payload = payload;
            this.totalAbsences = totalAbsences;
        }
    }

    private StudentFeatureSummary extractRiskFeatures(
            Long studentId,
            List<ClassSession> sessions,
            Map<Long, AttendanceRecord> stMap,
            int totalSessions,
            int banThreshold,
            double earlyMorningRatio,
            double classAvgAttRate) {

        int held = sessions.size();
        int unexcused = 0;
        int excused = 0;
        int present = 0;
        int lateCount = 0;
        int maxStreak = 0;
        int curStreak = 0;
        List<Double> delays = new ArrayList<>();
        List<Boolean> absentFlags = new ArrayList<>();

        for (ClassSession s : sessions) {
            AttendanceRecord r = stMap.get(s.getId());
            if (r == null || r.getVerificationStatus() == VerificationStatus.REJECTED) {
                unexcused++;
                curStreak++;
                maxStreak = Math.max(maxStreak, curStreak);
                absentFlags.add(true);
            } else if (r.getVerificationStatus() == VerificationStatus.EXCUSED) {
                excused++;
                curStreak++;
                maxStreak = Math.max(maxStreak, curStreak);
                absentFlags.add(true);
            } else {
                present++;
                curStreak = 0;
                absentFlags.add(false);
                if (r.getVerificationStatus() == VerificationStatus.LATE) {
                    lateCount++;
                }
                if (r.getScannedAt() != null && s.getStartedAt() != null) {
                    long sec = Math.max(0, Duration.between(s.getStartedAt(), r.getScannedAt()).getSeconds());
                    delays.add((double) Math.min(sec, 900));
                }
            }
        }

        int totalAbsences = unexcused + excused;
        double progressRatio = clamp01((double) held / Math.max(totalSessions, 1));
        double absenceRate = clamp01((double) unexcused / held);
        double excusedRate = clamp01((double) excused / held);

        int recentLen = Math.min(3, held);
        double recentAbsRate = absentFlags.subList(held - recentLen, held).stream().filter(b -> b).count() / (double) recentLen;
        int earlyLen = Math.min(3, held);
        double earlyAbsRate = absentFlags.subList(0, earlyLen).stream().filter(b -> b).count() / (double) earlyLen;
        double trend = Math.max(-1.0, Math.min(1.0, recentAbsRate - earlyAbsRate));

        double lateRatio = clamp01((double) lateCount / Math.max(present, 1));
        double avgDelay = delays.isEmpty()
                ? 120.0
                : delays.stream().mapToDouble(Double::doubleValue).average().orElse(120.0);

        int remainingAllowed = Math.max(-5, (banThreshold - 1) - totalAbsences);

        // Historical attendance rate of this student across all recorded attendance
        List<AttendanceRecord> allStudentRecs = recordRepository.findByStudentId(studentId);
        double pastAvgAtt = 0.85;
        if (!allStudentRecs.isEmpty()) {
            long ok = allStudentRecs.stream()
                    .filter(r -> r.getVerificationStatus() == VerificationStatus.VERIFIED
                            || r.getVerificationStatus() == VerificationStatus.LATE)
                    .count();
            pastAvgAtt = clamp01((double) ok / allStudentRecs.size());
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("student_id", String.valueOf(studentId));
        payload.put("sessions_held", held);
        payload.put("progress_ratio", round4(progressRatio));
        payload.put("absence_rate", round4(absenceRate));
        payload.put("excused_rate", round4(excusedRate));
        payload.put("max_absence_streak", maxStreak);
        payload.put("recent_absence_rate", round4(recentAbsRate));
        payload.put("attendance_trend", round4(trend));
        payload.put("late_reopen_ratio", round4(lateRatio));
        payload.put("avg_scan_delay_sec", round2(avgDelay));
        payload.put("early_morning_ratio", round4(earlyMorningRatio));
        payload.put("remaining_allowed_absences", remainingAllowed);
        payload.put("past_avg_attendance_rate", round4(pastAvgAtt));
        payload.put("class_avg_attendance_rate", round4(classAvgAttRate));

        return new StudentFeatureSummary(payload, totalAbsences);
    }

    private List<Map<String, Object>> buildFraudPayloads(ClassSession session, List<AttendanceRecord> records) {
        // Compute class GPS cluster centroid for this session
        List<AttendanceRecord> gpsRecs = records.stream()
                .filter(r -> r.getLatitude() != null && r.getLongitude() != null)
                .toList();
        Double centroidLat = gpsRecs.isEmpty() ? null : gpsRecs.stream().mapToDouble(AttendanceRecord::getLatitude).average().orElse(0.0);
        Double centroidLon = gpsRecs.isEmpty() ? null : gpsRecs.stream().mapToDouble(AttendanceRecord::getLongitude).average().orElse(0.0);

        // Compute scan delay mean & std in session for Z-score
        double[] delays = records.stream()
                .mapToDouble(r -> computeScanDelaySec(session, r))
                .toArray();
        double meanDelay = delays.length > 0 ? Arrays.stream(delays).average().orElse(60.0) : 60.0;
        double variance = 0.0;
        for (double d : delays) variance += (d - meanDelay) * (d - meanDelay);
        double stdDelay = delays.length > 1 ? Math.sqrt(variance / delays.length) : 30.0;
        if (stdDelay < 5.0) stdDelay = 30.0;

        Instant now = Instant.now();
        Instant since7d = now.minus(7, ChronoUnit.DAYS);
        Instant since30d = now.minus(30, ChronoUnit.DAYS);

        List<Map<String, Object>> payloads = new ArrayList<>();
        for (int i = 0; i < records.size(); i++) {
            AttendanceRecord r = records.get(i);
            boolean hasGps = r.getLatitude() != null && r.getLongitude() != null;

            double distSession = 0.0;
            if (r.getDistanceMeters() != null) {
                distSession = r.getDistanceMeters();
            } else if (hasGps && session.getLatitude() != null && session.getLongitude() != null) {
                distSession = GeoUtils.haversineDistance(session.getLatitude(), session.getLongitude(), r.getLatitude(), r.getLongitude());
            }

            double distCentroid = 0.0;
            if (hasGps && centroidLat != null && centroidLon != null && gpsRecs.size() >= 2) {
                distCentroid = GeoUtils.haversineDistance(centroidLat, centroidLon, r.getLatitude(), r.getLongitude());
            }

            double delaySec = delays[i];
            double delayZ = (delaySec - meanDelay) / stdDelay;

            int usedPin = (r.getNote() != null && r.getNote().toUpperCase().contains("PIN")) ? 1 : 0;

            int sharedDevCount = 1;
            if (r.getDeviceId() != null && !r.getDeviceId().isBlank()) {
                sharedDevCount = (int) Math.max(1, recordRepository.countDistinctStudentsByDeviceIdSince(r.getDeviceId(), since7d));
            }
            int devSwitchCount = (int) Math.max(1, recordRepository.countDistinctDevicesByStudentIdSince(r.getStudent().getId(), since30d));

            double travelSpeedKmh = computeImpossibleTravelSpeed(r);
            int isReopened = (r.getVerificationStatus() == VerificationStatus.LATE || session.getReopenedAt() != null) ? 1 : 0;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("record_id", String.valueOf(r.getId()));
            item.put("student_id", String.valueOf(r.getStudent().getId()));
            item.put("session_scan_count", records.size());
            item.put("distance_to_session_m", round2(distSession));
            item.put("distance_to_class_centroid_m", round2(distCentroid));
            item.put("has_gps", hasGps ? 1 : 0);
            item.put("scan_delay_sec", round2(delaySec));
            item.put("delay_zscore_in_session", round4(delayZ));
            item.put("used_pin_fallback", usedPin);
            item.put("device_shared_student_count", sharedDevCount);
            item.put("student_device_switch_count", devSwitchCount);
            item.put("impossible_travel_speed_kmh", round2(travelSpeedKmh));
            item.put("is_reopened_session", isReopened);
            payloads.add(item);
        }
        return payloads;
    }

    private double computeScanDelaySec(ClassSession session, AttendanceRecord r) {
        if (session.getStartedAt() == null || r.getScannedAt() == null) return 60.0;
        long sec = Duration.between(session.getStartedAt(), r.getScannedAt()).getSeconds();
        return Math.max(0.0, Math.min(900.0, sec));
    }

    private double computeImpossibleTravelSpeed(AttendanceRecord current) {
        if (current.getLatitude() == null || current.getLongitude() == null || current.getScannedAt() == null) {
            return 0.0;
        }
        List<AttendanceRecord> history = recordRepository.findByStudentIdOrderByScannedAtDesc(current.getStudent().getId());
        for (AttendanceRecord prev : history) {
            if (Objects.equals(prev.getId(), current.getId())) continue;
            if (prev.getLatitude() == null || prev.getLongitude() == null || prev.getScannedAt() == null) continue;
            long diffSec = Math.abs(Duration.between(prev.getScannedAt(), current.getScannedAt()).getSeconds());
            if (diffSec > 0 && diffSec <= 7200) { // within 2 hours
                double distMeters = GeoUtils.haversineDistance(prev.getLatitude(), prev.getLongitude(), current.getLatitude(), current.getLongitude());
                double km = distMeters / 1000.0;
                double hours = diffSec / 3600.0;
                return Math.min(500.0, km / Math.max(hours, 0.01));
            }
        }
        return 0.0;
    }

    // =========================================================================
    // Response Parsing Helpers
    // =========================================================================

    @SuppressWarnings("unchecked")
    private List<RiskStudentPredictionDto> parseRiskPredictions(
            Map<String, Object> aiResp,
            Map<String, User> userByIdStr,
            Map<String, Integer> absencesByIdStr,
            int sessionsHeld) {
        List<Map<String, Object>> rawList = (List<Map<String, Object>>) aiResp.getOrDefault("predictions", Collections.emptyList());
        List<RiskStudentPredictionDto> list = new ArrayList<>();
        for (Map<String, Object> m : rawList) {
            String sid = String.valueOf(m.get("student_id"));
            User u = userByIdStr.get(sid);

            RiskStudentPredictionDto dto = new RiskStudentPredictionDto();
            dto.setStudentId(sid);
            dto.setStudentCode(u != null ? u.getStudentCode() : "");
            dto.setStudentName(u != null ? u.getName() : "");
            dto.setStudentEmail(u != null ? u.getEmail() : "");
            dto.setSessionsHeld(sessionsHeld);
            dto.setTotalAbsences(absencesByIdStr.getOrDefault(sid, 0));
            dto.setRiskProbability(toDouble(m.get("risk_probability")));
            dto.setRiskPercent(toDouble(m.get("risk_percent")));
            dto.setRiskLevel(String.valueOf(m.getOrDefault("risk_level", "LOW")));
            dto.setConfidenceLevel(String.valueOf(m.getOrDefault("confidence_level", "MEDIUM")));
            dto.setReasons(toStringList(m.get("reasons")));

            List<Map<String, Object>> factorsRaw = (List<Map<String, Object>>) m.getOrDefault("top_factors", Collections.emptyList());
            List<FeatureContributionDto> factors = new ArrayList<>();
            for (Map<String, Object> f : factorsRaw) {
                FeatureContributionDto fc = new FeatureContributionDto();
                fc.setFeature(String.valueOf(f.getOrDefault("feature", "")));
                fc.setLabelVi(String.valueOf(f.getOrDefault("label_vi", "")));
                fc.setShapValue(toDouble(f.get("shap_value")));
                fc.setDirection(String.valueOf(f.getOrDefault("direction", "INCREASE_RISK")));
                factors.add(fc);
            }
            dto.setTopFactors(factors);
            list.add(dto);
        }
        return list;
    }

    @SuppressWarnings("unchecked")
    private List<FraudRecordAnalysisDto> parseFraudPredictions(
            Map<String, Object> aiResp,
            Map<String, AttendanceRecord> recordById) {
        List<Map<String, Object>> rawList = (List<Map<String, Object>>) aiResp.getOrDefault("predictions", Collections.emptyList());
        List<FraudRecordAnalysisDto> list = new ArrayList<>();
        for (Map<String, Object> m : rawList) {
            String recIdStr = String.valueOf(m.get("record_id"));
            AttendanceRecord rec = recordById.get(recIdStr);

            FraudRecordAnalysisDto dto = new FraudRecordAnalysisDto();
            dto.setRecordId(rec != null ? rec.getId() : parseLongOrNull(recIdStr));
            dto.setStudentId(String.valueOf(m.get("student_id")));
            dto.setStudentCode(rec != null && rec.getStudent() != null ? rec.getStudent().getStudentCode() : "");
            dto.setStudentName(rec != null && rec.getStudent() != null ? rec.getStudent().getName() : "");
            dto.setFraudScore(toDouble(m.get("fraud_score")));
            dto.setFraudPercent(toDouble(m.get("fraud_percent")));
            dto.setFraudLevel(String.valueOf(m.getOrDefault("fraud_level", "NORMAL")));
            dto.setConfidenceLevel(String.valueOf(m.getOrDefault("confidence_level", "HIGH")));
            dto.setXgbProbability(toDouble(m.get("xgb_probability")));
            dto.setIforestAnomalyScore(toDouble(m.get("iforest_anomaly_score")));
            dto.setReasons(toStringList(m.get("reasons")));
            list.add(dto);
        }
        return list;
    }

    private User resolveStudent(String identifier) {
        Long id = parseLongOrNull(identifier);
        return (id != null ? userRepository.findById(id) : Optional.<User>empty())
                .or(() -> userRepository.findByStudentCode(identifier))
                .or(() -> userRepository.findByEmail(identifier))
                .orElseThrow(() -> new ResourceNotFoundException("Student not found: " + identifier));
    }

    private static Long parseLongOrNull(String val) {
        if (val == null || val.isBlank()) return null;
        try { return Long.parseLong(val.trim()); } catch (NumberFormatException e) { return null; }
    }

    private static double toDouble(Object o) {
        if (o instanceof Number n) return n.doubleValue();
        try { return o != null ? Double.parseDouble(o.toString()) : 0.0; } catch (Exception e) { return 0.0; }
    }

    @SuppressWarnings("unchecked")
    private static List<String> toStringList(Object o) {
        if (o instanceof List<?> list) {
            return list.stream().map(String::valueOf).collect(Collectors.toList());
        }
        return new ArrayList<>();
    }

    private static double clamp01(double v) {
        return Math.max(0.0, Math.min(1.0, v));
    }

    private static double round4(double v) {
        return Math.round(v * 10000.0) / 10000.0;
    }

    private static double round2(double v) {
        return Math.round(v * 100.0) / 100.0;
    }
}
