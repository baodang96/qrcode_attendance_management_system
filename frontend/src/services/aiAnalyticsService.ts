import api from './api';

export interface FeatureContributionDto {
  feature: string;
  labelVi: string;
  shapValue: number;
  direction: 'INCREASE_RISK' | 'DECREASE_RISK';
}

export interface RiskStudentPredictionDto {
  studentId: string;
  studentCode: string;
  studentName: string;
  studentEmail: string;
  sessionsHeld: number;
  totalAbsences: number;
  riskProbability: number;
  riskPercent: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  confidenceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  reasons: string[];
  topFactors: FeatureContributionDto[];
}

export interface CourseRiskReportDto {
  courseId: number;
  courseName: string;
  subjectCode: string;
  subjectName: string;
  totalSessions: number;
  sessionsHeld: number;
  aiServiceAvailable: boolean;
  modelVersion?: string;
  highRiskCount: number;
  mediumRiskCount: number;
  lowRiskCount: number;
  predictions: RiskStudentPredictionDto[];
}

export interface StudentMyRiskItemDto {
  courseId: number;
  courseName: string;
  subjectCode: string;
  subjectName: string;
  sessionsHeld: number;
  totalSessions: number;
  totalAbsences: number;
  riskProbability: number;
  riskPercent: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  confidenceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  reasons: string[];
}

export interface FraudRecordAnalysisDto {
  recordId: number;
  studentId: string;
  studentCode: string;
  studentName: string;
  fraudScore: number;
  fraudPercent: number;
  fraudLevel: 'NORMAL' | 'SUSPICIOUS' | 'HIGH_RISK';
  confidenceLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  xgbProbability: number;
  iforestAnomalyScore: number;
  reasons: string[];
}

export interface SessionFraudReportDto {
  sessionId: number;
  aiServiceAvailable: boolean;
  modelVersion?: string;
  totalScanned: number;
  highRiskCount: number;
  suspiciousCount: number;
  normalCount: number;
  records: FraudRecordAnalysisDto[];
}

export interface ModelMetricRow {
  model: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  roc_auc: number;
  pr_auc: number;
  brier_score: number;
  ece: number;
  cv_f1_mean?: number;
  cv_f1_std?: number;
}

export interface ModelsMetricsResponse {
  aiServiceAvailable: boolean;
  service_version?: string;
  message?: string;
  risk_model?: {
    selected_model: string;
    training_seconds: number;
    best_metrics: ModelMetricRow;
    comparison: ModelMetricRow[];
  };
  fraud_model?: {
    selected_model: string;
    training_seconds: number;
    best_metrics: ModelMetricRow;
    comparison: ModelMetricRow[];
  };
}

export const aiAnalyticsService = {
  async getCourseRiskPredictions(courseId: string | number): Promise<CourseRiskReportDto> {
    const res = await api.get<CourseRiskReportDto>(`/ai-analytics/courses/${courseId}/risk-predictions`);
    return res.data;
  },

  async getMyRiskPredictions(): Promise<StudentMyRiskItemDto[]> {
    const res = await api.get<StudentMyRiskItemDto[]>('/ai-analytics/my-risk');
    return res.data;
  },

  async analyzeSessionFraud(sessionId: string | number): Promise<SessionFraudReportDto> {
    const res = await api.get<SessionFraudReportDto>(`/ai-analytics/sessions/${sessionId}/fraud-analysis`);
    return res.data;
  },

  async getModelsMetrics(): Promise<ModelsMetricsResponse> {
    const res = await api.get<ModelsMetricsResponse>('/ai-analytics/models/metrics');
    return res.data;
  },
};
