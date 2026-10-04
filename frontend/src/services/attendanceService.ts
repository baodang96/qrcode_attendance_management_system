import api from './api';

export interface AttendanceResponse {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  scannedAt: string | null;
  verificationStatus: 'VERIFIED' | 'DUPLICATE' | 'REJECTED' | 'EXCUSED';
  note?: string | null;
  message: string | null;
}

export const attendanceService = {
  async submitAttendance(qrToken: string): Promise<AttendanceResponse> {
    const response = await api.post<AttendanceResponse>('/attendance', { qrToken });
    return response.data;
  },

  async getSessionAttendance(sessionId: string): Promise<AttendanceResponse[]> {
    const response = await api.get<AttendanceResponse[]>(`/sessions/${sessionId}/attendance`);
    return response.data;
  },

  async updateStudentAttendance(sessionId: string, studentId: string, verificationStatus: string, note?: string): Promise<AttendanceResponse> {
    const response = await api.put<AttendanceResponse>(`/sessions/${sessionId}/attendance/${studentId}`, {
      verificationStatus,
      note,
    });
    return response.data;
  },

  async getMyAttendance(): Promise<AttendanceResponse[]> {
    const response = await api.get<AttendanceResponse[]>('/attendance/my');
    return response.data;
  },
};
