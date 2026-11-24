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
  status: 'ACTIVE' | 'EXPIRED' | 'CLOSED' | 'REOPENED';
  attendanceCount: number;
  enrolledCount: number;
  latitude?: number;
  longitude?: number;
  maxRadiusMeters?: number;
  geofencingEnabled?: boolean;
  canReopen?: boolean;
  reopenedAt?: string;
  hasReopened?: boolean;
  lessonId?: number;
  lessonOrder?: number;
  lessonDate?: string;
  startPeriod?: number;
  endPeriod?: number;
  lessonStartTime?: string;
  lessonEndTime?: string;
}

export interface ClassGroup {
  id: string;
  name: string;
  courseName: string;
  courseCode: string;
  lecturerName: string;
  semester?: string;
}

export const sessionService = {
  async createSession(
    classGroupId: string,
    durationMinutes: number = 10,
    latitude?: number,
    longitude?: number,
    maxRadiusMeters?: number
  ): Promise<SessionResponse> {
    const payload: Record<string, any> = { classGroupId, durationMinutes };
    if (latitude != null && longitude != null) {
      payload.latitude = latitude;
      payload.longitude = longitude;
      payload.maxRadiusMeters = maxRadiusMeters ?? 100;
    }
    const response = await api.post<SessionResponse>('/sessions', payload);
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

  async reopenSession(
    id: string,
    durationMinutes: number = 15,
    latitude?: number,
    longitude?: number,
    maxRadiusMeters?: number
  ): Promise<SessionResponse> {
    const payload: {
      durationMinutes: number;
      latitude?: number;
      longitude?: number;
      maxRadiusMeters?: number;
    } = { durationMinutes };
    if (latitude !== undefined && longitude !== undefined) {
      payload.latitude = latitude;
      payload.longitude = longitude;
    }
    if (maxRadiusMeters !== undefined) {
      payload.maxRadiusMeters = maxRadiusMeters;
    }
    const response = await api.put<SessionResponse>(`/sessions/${id}/reopen`, payload);
    return response.data;
  },

  async getClassGroups(): Promise<ClassGroup[]> {
    const response = await api.get<ClassGroup[]>('/class-groups');
    return response.data;
  },

  async getSessionsByClassGroup(classGroupId: string): Promise<SessionResponse[]> {
    const response = await api.get<SessionResponse[]>(`/sessions/class-group/${classGroupId}`);
    return response.data;
  },

  getQrCodeUrl(sessionId: string): string {
    const token = localStorage.getItem('accessToken');
    return `/api/sessions/${sessionId}/qrcode?token=${token}`;
  },

  isExpired(session: SessionResponse): boolean {
    if (session.status === 'CLOSED' || session.status === 'EXPIRED') return true;
    if (!session.qrExpiresAt) return false;
    return new Date(session.qrExpiresAt).getTime() <= Date.now();
  },

  checkAndUpdateStatus(session: SessionResponse): SessionResponse {
    if ((session.status === 'ACTIVE' || session.status === 'REOPENED') && session.qrExpiresAt) {
      if (new Date(session.qrExpiresAt).getTime() <= Date.now()) {
        const newStatus = session.status === 'REOPENED' ? 'CLOSED' : 'EXPIRED';
        return { ...session, status: newStatus, endedAt: session.qrExpiresAt };
      }
    }
    return session;
  },
};
