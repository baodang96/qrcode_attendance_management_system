import api from './api';
import { SessionFraudReportDto, StudentMyRiskItemDto } from '@/types';

export const aiAnalyticsService = {
  async getMyRiskPredictions(): Promise<StudentMyRiskItemDto[]> {
    const res = await api.get<StudentMyRiskItemDto[]>('/ai-analytics/my-risk');
    return res.data;
  },

  async analyzeSessionFraud(sessionId: string | number): Promise<SessionFraudReportDto> {
    const res = await api.get<SessionFraudReportDto>(`/ai-analytics/sessions/${sessionId}/fraud-analysis`);
    return res.data;
  },
};
