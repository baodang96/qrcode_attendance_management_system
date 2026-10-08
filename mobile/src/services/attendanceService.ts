import api from './api';
import { AttendanceResponse } from '@/types';

export const attendanceService = {
  async submitAttendance(qrToken: string): Promise<AttendanceResponse> {
    const response = await api.post<AttendanceResponse>('/attendance', { qrToken });
    return response.data;
  },

  async getSessionAttendance(sessionId: string): Promise<AttendanceResponse[]> {
    const response = await api.get<AttendanceResponse[]>(`/sessions/${sessionId}/attendance`);
    return response.data;
  },

  async updateStudentAttendance(
    sessionId: string,
    studentId: string,
    verificationStatus: string,
    note?: string
  ): Promise<AttendanceResponse> {
    const response = await api.put<AttendanceResponse>(
      `/sessions/${sessionId}/attendance/${studentId}`,
      {
        verificationStatus,
        note,
      }
    );
    return response.data;
  },

  async getMyAttendance(): Promise<AttendanceResponse[]> {
    const response = await api.get<AttendanceResponse[]>('/attendance/my');
    return response.data;
  },
};
