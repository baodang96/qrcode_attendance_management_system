package com.example.attendance.dto;

import java.util.ArrayList;
import java.util.List;

/**
 * DTOs for Custom-Trained AI Analytics Service (Early Exam-Ban Risk Prediction & Attendance Fraud Detection).
 */
public final class AiAnalyticsDtos {

    private AiAnalyticsDtos() {}

    public static class FeatureContributionDto {
        private String feature;
        private String labelVi;
        private double shapValue;
        private String direction;

        public String getFeature() { return feature; }
        public void setFeature(String feature) { this.feature = feature; }

        public String getLabelVi() { return labelVi; }
        public void setLabelVi(String labelVi) { this.labelVi = labelVi; }

        public double getShapValue() { return shapValue; }
        public void setShapValue(double shapValue) { this.shapValue = shapValue; }

        public String getDirection() { return direction; }
        public void setDirection(String direction) { this.direction = direction; }
    }

    public static class RiskStudentPredictionDto {
        private String studentId;
        private String studentCode;
        private String studentName;
        private String studentEmail;
        private int sessionsHeld;
        private int totalAbsences;
        private double riskProbability;
        private double riskPercent;
        private String riskLevel; // LOW, MEDIUM, HIGH
        private String confidenceLevel; // LOW, MEDIUM, HIGH
        private List<String> reasons = new ArrayList<>();
        private List<FeatureContributionDto> topFactors = new ArrayList<>();

        public String getStudentId() { return studentId; }
        public void setStudentId(String studentId) { this.studentId = studentId; }

        public String getStudentCode() { return studentCode; }
        public void setStudentCode(String studentCode) { this.studentCode = studentCode; }

        public String getStudentName() { return studentName; }
        public void setStudentName(String studentName) { this.studentName = studentName; }

        public String getStudentEmail() { return studentEmail; }
        public void setStudentEmail(String studentEmail) { this.studentEmail = studentEmail; }

        public int getSessionsHeld() { return sessionsHeld; }
        public void setSessionsHeld(int sessionsHeld) { this.sessionsHeld = sessionsHeld; }

        public int getTotalAbsences() { return totalAbsences; }
        public void setTotalAbsences(int totalAbsences) { this.totalAbsences = totalAbsences; }

        public double getRiskProbability() { return riskProbability; }
        public void setRiskProbability(double riskProbability) { this.riskProbability = riskProbability; }

        public double getRiskPercent() { return riskPercent; }
        public void setRiskPercent(double riskPercent) { this.riskPercent = riskPercent; }

        public String getRiskLevel() { return riskLevel; }
        public void setRiskLevel(String riskLevel) { this.riskLevel = riskLevel; }

        public String getConfidenceLevel() { return confidenceLevel; }
        public void setConfidenceLevel(String confidenceLevel) { this.confidenceLevel = confidenceLevel; }

        public List<String> getReasons() { return reasons; }
        public void setReasons(List<String> reasons) { this.reasons = reasons; }

        public List<FeatureContributionDto> getTopFactors() { return topFactors; }
        public void setTopFactors(List<FeatureContributionDto> topFactors) { this.topFactors = topFactors; }
    }

    public static class CourseRiskReportDto {
        private Long courseId;
        private String courseName;
        private String subjectCode;
        private String subjectName;
        private int totalSessions;
        private int sessionsHeld;
        private boolean aiServiceAvailable;
        private String modelVersion;
        private int highRiskCount;
        private int mediumRiskCount;
        private int lowRiskCount;
        private List<RiskStudentPredictionDto> predictions = new ArrayList<>();

        public Long getCourseId() { return courseId; }
        public void setCourseId(Long courseId) { this.courseId = courseId; }

        public String getCourseName() { return courseName; }
        public void setCourseName(String courseName) { this.courseName = courseName; }

        public String getSubjectCode() { return subjectCode; }
        public void setSubjectCode(String subjectCode) { this.subjectCode = subjectCode; }

        public String getSubjectName() { return subjectName; }
        public void setSubjectName(String subjectName) { this.subjectName = subjectName; }

        public int getTotalSessions() { return totalSessions; }
        public void setTotalSessions(int totalSessions) { this.totalSessions = totalSessions; }

        public int getSessionsHeld() { return sessionsHeld; }
        public void setSessionsHeld(int sessionsHeld) { this.sessionsHeld = sessionsHeld; }

        public boolean isAiServiceAvailable() { return aiServiceAvailable; }
        public void setAiServiceAvailable(boolean aiServiceAvailable) { this.aiServiceAvailable = aiServiceAvailable; }

        public String getModelVersion() { return modelVersion; }
        public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }

        public int getHighRiskCount() { return highRiskCount; }
        public void setHighRiskCount(int highRiskCount) { this.highRiskCount = highRiskCount; }

        public int getMediumRiskCount() { return mediumRiskCount; }
        public void setMediumRiskCount(int mediumRiskCount) { this.mediumRiskCount = mediumRiskCount; }

        public int getLowRiskCount() { return lowRiskCount; }
        public void setLowRiskCount(int lowRiskCount) { this.lowRiskCount = lowRiskCount; }

        public List<RiskStudentPredictionDto> getPredictions() { return predictions; }
        public void setPredictions(List<RiskStudentPredictionDto> predictions) { this.predictions = predictions; }
    }

    public static class StudentMyRiskItemDto {
        private Long courseId;
        private String courseName;
        private String subjectCode;
        private String subjectName;
        private int sessionsHeld;
        private int totalSessions;
        private int totalAbsences;
        private double riskProbability;
        private double riskPercent;
        private String riskLevel;
        private String confidenceLevel;
        private List<String> reasons = new ArrayList<>();

        public Long getCourseId() { return courseId; }
        public void setCourseId(Long courseId) { this.courseId = courseId; }

        public String getCourseName() { return courseName; }
        public void setCourseName(String courseName) { this.courseName = courseName; }

        public String getSubjectCode() { return subjectCode; }
        public void setSubjectCode(String subjectCode) { this.subjectCode = subjectCode; }

        public String getSubjectName() { return subjectName; }
        public void setSubjectName(String subjectName) { this.subjectName = subjectName; }

        public int getSessionsHeld() { return sessionsHeld; }
        public void setSessionsHeld(int sessionsHeld) { this.sessionsHeld = sessionsHeld; }

        public int getTotalSessions() { return totalSessions; }
        public void setTotalSessions(int totalSessions) { this.totalSessions = totalSessions; }

        public int getTotalAbsences() { return totalAbsences; }
        public void setTotalAbsences(int totalAbsences) { this.totalAbsences = totalAbsences; }

        public double getRiskProbability() { return riskProbability; }
        public void setRiskProbability(double riskProbability) { this.riskProbability = riskProbability; }

        public double getRiskPercent() { return riskPercent; }
        public void setRiskPercent(double riskPercent) { this.riskPercent = riskPercent; }

        public String getRiskLevel() { return riskLevel; }
        public void setRiskLevel(String riskLevel) { this.riskLevel = riskLevel; }

        public String getConfidenceLevel() { return confidenceLevel; }
        public void setConfidenceLevel(String confidenceLevel) { this.confidenceLevel = confidenceLevel; }

        public List<String> getReasons() { return reasons; }
        public void setReasons(List<String> reasons) { this.reasons = reasons; }
    }

    public static class FraudRecordAnalysisDto {
        private Long recordId;
        private String studentId;
        private String studentCode;
        private String studentName;
        private double fraudScore;
        private double fraudPercent;
        private String fraudLevel; // NORMAL, SUSPICIOUS, HIGH_RISK
        private String confidenceLevel;
        private double xgbProbability;
        private double iforestAnomalyScore;
        private List<String> reasons = new ArrayList<>();

        public Long getRecordId() { return recordId; }
        public void setRecordId(Long recordId) { this.recordId = recordId; }

        public String getStudentId() { return studentId; }
        public void setStudentId(String studentId) { this.studentId = studentId; }

        public String getStudentCode() { return studentCode; }
        public void setStudentCode(String studentCode) { this.studentCode = studentCode; }

        public String getStudentName() { return studentName; }
        public void setStudentName(String studentName) { this.studentName = studentName; }

        public double getFraudScore() { return fraudScore; }
        public void setFraudScore(double fraudScore) { this.fraudScore = fraudScore; }

        public double getFraudPercent() { return fraudPercent; }
        public void setFraudPercent(double fraudPercent) { this.fraudPercent = fraudPercent; }

        public String getFraudLevel() { return fraudLevel; }
        public void setFraudLevel(String fraudLevel) { this.fraudLevel = fraudLevel; }

        public String getConfidenceLevel() { return confidenceLevel; }
        public void setConfidenceLevel(String confidenceLevel) { this.confidenceLevel = confidenceLevel; }

        public double getXgbProbability() { return xgbProbability; }
        public void setXgbProbability(double xgbProbability) { this.xgbProbability = xgbProbability; }

        public double getIforestAnomalyScore() { return iforestAnomalyScore; }
        public void setIforestAnomalyScore(double iforestAnomalyScore) { this.iforestAnomalyScore = iforestAnomalyScore; }

        public List<String> getReasons() { return reasons; }
        public void setReasons(List<String> reasons) { this.reasons = reasons; }
    }

    public static class SessionFraudReportDto {
        private Long sessionId;
        private boolean aiServiceAvailable;
        private String modelVersion;
        private int totalScanned;
        private int highRiskCount;
        private int suspiciousCount;
        private int normalCount;
        private List<FraudRecordAnalysisDto> records = new ArrayList<>();

        public Long getSessionId() { return sessionId; }
        public void setSessionId(Long sessionId) { this.sessionId = sessionId; }

        public boolean isAiServiceAvailable() { return aiServiceAvailable; }
        public void setAiServiceAvailable(boolean aiServiceAvailable) { this.aiServiceAvailable = aiServiceAvailable; }

        public String getModelVersion() { return modelVersion; }
        public void setModelVersion(String modelVersion) { this.modelVersion = modelVersion; }

        public int getTotalScanned() { return totalScanned; }
        public void setTotalScanned(int totalScanned) { this.totalScanned = totalScanned; }

        public int getHighRiskCount() { return highRiskCount; }
        public void setHighRiskCount(int highRiskCount) { this.highRiskCount = highRiskCount; }

        public int getSuspiciousCount() { return suspiciousCount; }
        public void setSuspiciousCount(int suspiciousCount) { this.suspiciousCount = suspiciousCount; }

        public int getNormalCount() { return normalCount; }
        public void setNormalCount(int normalCount) { this.normalCount = normalCount; }

        public List<FraudRecordAnalysisDto> getRecords() { return records; }
        public void setRecords(List<FraudRecordAnalysisDto> records) { this.records = records; }
    }
}
