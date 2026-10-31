import api from './api';

export interface AttendanceResponse {
  id: string;
  sessionId: string;
  studentId: string;
  studentName: string;
  studentEmail: string;
  scannedAt: string | null;
  verificationStatus: 'VERIFIED' | 'LATE' | 'DUPLICATE' | 'REJECTED' | 'EXCUSED' | 'ABSENT';
  note?: string | null;
  message: string | null;
  latitude?: number | null;
  longitude?: number | null;
  distanceMeters?: number | null;
  deviceId?: string | null;
}

export const attendanceService = {
  async submitAttendance(qrToken: string, latitude?: number, longitude?: number, deviceId?: string): Promise<AttendanceResponse> {
    const payload: { qrToken: string; latitude?: number; longitude?: number; deviceId?: string } = { qrToken };
    if (latitude != null && longitude != null) {
      payload.latitude = latitude;
      payload.longitude = longitude;
    }
    if (deviceId) {
      payload.deviceId = deviceId;
    }
    const response = await api.post<AttendanceResponse>('/attendance', payload);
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
