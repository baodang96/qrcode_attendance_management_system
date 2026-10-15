import api from './api';

export interface SessionSummary {
  sessionId: string;
  startedAt: string;
  attendedCount: number;
  enrolledCount: number;
  attendancePercent: number;
}

export interface ReportResponse {
  classGroupId: string;
  classGroupName: string;
  courseName: string;
  courseCode: string;
  semester?: string;
  totalSessions: number;
  courseTotalSessions?: number;
  totalEnrolled: number;
  warningStudentCount: number;
  averageAttendancePercent: number;
  sessions: SessionSummary[];
}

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
