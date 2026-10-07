import api from './api';
import { ReportResponse } from '@/types';

export const reportService = {
  async getReports(): Promise<ReportResponse[]> {
    const response = await api.get<ReportResponse[]>('/reports/attendance');
    return response.data;
  },

  async getClassGroupReport(classGroupId: string): Promise<ReportResponse> {
    const response = await api.get<ReportResponse>(`/reports/attendance/${classGroupId}`);
    return response.data;
  },
};
