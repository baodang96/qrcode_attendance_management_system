import api from './api';

export interface SessionResponse {
  id: string;
  classGroupId: string;
  classGroupName: string;
  courseName: string;
  courseCode: string;
  lecturerId: string;
  lecturerName: string;
  startedAt: string;
  endedAt: string | null;
  qrToken: string;
  qrExpiresAt: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED';
  attendanceCount: number;
  enrolledCount: number;
}

export interface ClassGroup {
  id: string;
  name: string;
  courseName: string;
  courseCode: string;
  lecturerName: string;
}

export const sessionService = {
  async createSession(classGroupId: string, durationMinutes: number = 10): Promise<SessionResponse> {
    const response = await api.post<SessionResponse>('/sessions', { classGroupId, durationMinutes });
    return response.data;
  },

  async getSessions(): Promise<SessionResponse[]> {
    const response = await api.get<SessionResponse[]>('/sessions');
    return response.data;
  },

  async getSession(id: string): Promise<SessionResponse> {
    const response = await api.get<SessionResponse>(`/sessions/${id}`);
    return response.data;
  },

  async closeSession(id: string): Promise<SessionResponse> {
    const response = await api.put<SessionResponse>(`/sessions/${id}/close`);
    return response.data;
  },

  async getClassGroups(): Promise<ClassGroup[]> {
    const response = await api.get<ClassGroup[]>('/class-groups');
    return response.data;
  },

  getQrCodeUrl(sessionId: string): string {
    const token = localStorage.getItem('accessToken');
    return `http://localhost:8080/api/sessions/${sessionId}/qrcode?token=${token}`;
  },
};
