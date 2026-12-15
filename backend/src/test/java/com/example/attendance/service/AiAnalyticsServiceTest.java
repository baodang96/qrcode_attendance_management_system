package com.example.attendance.service;

import com.example.attendance.dto.AiAnalyticsDtos.*;
import com.example.attendance.entity.*;
import com.example.attendance.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AiAnalyticsServiceTest {

    @Mock private CourseRepository courseRepository;
    @Mock private ClassSessionRepository sessionRepository;
    @Mock private StudentEnrollmentRepository enrollmentRepository;
    @Mock private AttendanceRecordRepository recordRepository;
    @Mock private UserRepository userRepository;

    private StubAiAnalyticsClient aiClient;
    private AiAnalyticsService service;

    static class StubAiAnalyticsClient extends AiAnalyticsClient {
        boolean available = true;
        Optional<Map<String, Object>> riskResp = Optional.empty();
        Optional<Map<String, Object>> fraudResp = Optional.empty();
        Map<String, Object> lastRiskPayload;
        Map<String, Object> lastFraudPayload;

        StubAiAnalyticsClient() {
            super("http://localhost:8001", true, 1000);
        }

        @Override
        public boolean isAvailable() {
            return available;
        }

        @Override
        public Optional<Map<String, Object>> predictExamBanRisk(Map<String, Object> payload) {
            this.lastRiskPayload = payload;
            return riskResp;
        }

        @Override
        public Optional<Map<String, Object>> predictFraudScore(Map<String, Object> payload) {
            this.lastFraudPayload = payload;
            return fraudResp;
        }
    }

    @BeforeEach
    void setUp() {
        aiClient = new StubAiAnalyticsClient();
        service = new AiAnalyticsService(
                aiClient, courseRepository, sessionRepository,
                enrollmentRepository, recordRepository, userRepository
        );
    }

    @Test
    void getCourseRiskPredictions_returnsMappedPredictionsAndCounts() {
        Course course = new Course();
        course.setId(10L);
        course.setName("DHKTPM17A");
        course.setTotalSessions(15);

        User student = new User();
        student.setId(100L);
        student.setStudentCode("21000001");
        student.setName("Nguyen Van A");
        student.setEmail("a@iuh.edu.vn");

        StudentEnrollment enrollment = new StudentEnrollment();
        enrollment.setCourse(course);
        enrollment.setStudent(student);

        Instant now = Instant.now();
        ClassSession s1 = new ClassSession();
        s1.setId(1L);
        s1.setCourse(course);
        s1.setStartedAt(now.minus(14, ChronoUnit.DAYS));

        ClassSession s2 = new ClassSession();
        s2.setId(2L);
        s2.setCourse(course);
        s2.setStartedAt(now.minus(7, ChronoUnit.DAYS));

        ClassSession s3 = new ClassSession();
        s3.setId(3L);
        s3.setCourse(course);
        s3.setStartedAt(now.minus(1, ChronoUnit.DAYS));

        // Student only attended s1, missed s2 and s3
        AttendanceRecord rec1 = new AttendanceRecord(1L, s1, student, VerificationStatus.VERIFIED);
        rec1.setScannedAt(s1.getStartedAt().plusSeconds(45));

        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L)).thenReturn(List.of(s1, s2, s3));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(List.of(enrollment));
        when(recordRepository.findBySessionIdIn(List.of(1L, 2L, 3L))).thenReturn(List.of(rec1));
        when(recordRepository.findByStudentId(100L)).thenReturn(List.of(rec1));

        aiClient.riskResp = Optional.of(Map.of(
                "model_version", "1.0.0",
                "predictions", List.of(Map.of(
                        "student_id", "100",
                        "risk_probability", 0.82,
                        "risk_percent", 82.0,
                        "risk_level", "HIGH",
                        "confidence_level", "MEDIUM",
                        "reasons", List.of("Có chuỗi vắng liên tiếp 2 buổi"),
                        "top_factors", List.of(Map.of(
                                "feature", "max_absence_streak",
                                "label_vi", "Chuỗi buổi vắng liên tiếp dài nhất",
                                "shap_value", 0.95,
                                "direction", "INCREASE_RISK"
                        ))
                ))
        ));

        CourseRiskReportDto result = service.getCourseRiskPredictions(10L);

        assertTrue(result.isAiServiceAvailable());
        assertEquals(1, result.getHighRiskCount());
        assertEquals(0, result.getMediumRiskCount());
        assertEquals(1, result.getPredictions().size());
        RiskStudentPredictionDto pred = result.getPredictions().get(0);
        assertEquals("21000001", pred.getStudentCode());
        assertEquals(2, pred.getTotalAbsences());
        assertEquals(82.0, pred.getRiskPercent());
        assertEquals("HIGH", pred.getRiskLevel());
        assertEquals(1, pred.getTopFactors().size());

        @SuppressWarnings("unchecked")
        List<Map<String, Object>> sentStudents = (List<Map<String, Object>>) aiClient.lastRiskPayload.get("students");
        assertEquals(1, sentStudents.size());
        assertEquals(2, sentStudents.get(0).get("max_absence_streak"));
        assertEquals(3, sentStudents.get(0).get("sessions_held"));
    }

    @Test
    void getCourseRiskPredictions_gracefulFallbackWhenAiServiceOffline() {
        Course course = new Course();
        course.setId(10L);
        course.setName("DHKTPM17A");
        course.setTotalSessions(15);

        User student = new User();
        student.setId(100L);
        StudentEnrollment enrollment = new StudentEnrollment();
        enrollment.setCourse(course);
        enrollment.setStudent(student);

        ClassSession s1 = new ClassSession();
        s1.setId(1L);
        s1.setCourse(course);
        s1.setStartedAt(Instant.now());

        when(courseRepository.findById(10L)).thenReturn(Optional.of(course));
        when(sessionRepository.findByCourseIdOrderByStartedAtAsc(10L)).thenReturn(List.of(s1));
        when(enrollmentRepository.findByCourseId(10L)).thenReturn(List.of(enrollment));
        when(recordRepository.findBySessionIdIn(any())).thenReturn(Collections.emptyList());
        when(recordRepository.findByStudentId(anyLong())).thenReturn(Collections.emptyList());
        aiClient.riskResp = Optional.empty();

        CourseRiskReportDto result = service.getCourseRiskPredictions(10L);

        assertFalse(result.isAiServiceAvailable());
        assertTrue(result.getPredictions().isEmpty());
    }

    @Test
    void analyzeSessionFraud_persistsScoresAndComputesCounts() {
        ClassSession session = new ClassSession();
        session.setId(50L);
        session.setStartedAt(Instant.now().minusSeconds(120));
        session.setLatitude(10.8221);
        session.setLongitude(106.6874);

        User s1 = new User();
        s1.setId(201L);
        s1.setStudentCode("21000002");
        s1.setName("Tran Van B");

        AttendanceRecord rec = new AttendanceRecord(501L, session, s1, VerificationStatus.VERIFIED);
        rec.setScannedAt(Instant.now());
        rec.setLatitude(10.8240);
        rec.setLongitude(106.6890);
        rec.setDistanceMeters(220.0);
        rec.setDeviceId("DEV_SHARED");

        when(sessionRepository.findById(50L)).thenReturn(Optional.of(session));
        when(recordRepository.findBySessionIdOrderByScannedAtDesc(50L)).thenReturn(List.of(rec));
        when(recordRepository.countDistinctStudentsByDeviceIdSince(eq("DEV_SHARED"), any())).thenReturn(3L);
        when(recordRepository.countDistinctDevicesByStudentIdSince(eq(201L), any())).thenReturn(2L);
        when(recordRepository.findByStudentIdOrderByScannedAtDesc(201L)).thenReturn(List.of(rec));

        aiClient.fraudResp = Optional.of(Map.of(
                "model_version", "1.0.0",
                "predictions", List.of(Map.of(
                        "record_id", "501",
                        "student_id", "201",
                        "fraud_score", 0.89,
                        "fraud_percent", 89.0,
                        "fraud_level", "HIGH_RISK",
                        "confidence_level", "HIGH",
                        "xgb_probability", 0.92,
                        "iforest_anomaly_score", 0.77,
                        "reasons", List.of("Thiết bị dùng chung cho 3 sinh viên trong 7 ngày gần nhất")
                ))
        ));

        SessionFraudReportDto result = service.analyzeSessionFraud(50L);

        assertTrue(result.isAiServiceAvailable());
        assertEquals(1, result.getHighRiskCount());
        assertEquals(0.89, rec.getFraudScore());
        assertEquals("HIGH_RISK", rec.getFraudLevel());
        assertNotNull(rec.getFraudReasons());
        verify(recordRepository).save(rec);
    }

    @Test
    void scoreSingleRecordQuietly_neverThrowsOnException() {
        ClassSession session = new ClassSession();
        session.setId(55L);
        User u = new User();
        u.setId(1L);
        AttendanceRecord rec = new AttendanceRecord(1L, session, u, VerificationStatus.VERIFIED);

        when(recordRepository.findBySessionId(55L)).thenThrow(new RuntimeException("Simulated DB glitch"));

        assertDoesNotThrow(() -> service.scoreSingleRecordQuietly(rec, false));
    }
}
