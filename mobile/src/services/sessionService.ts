import api from './api';
import { SessionResponse } from '@/types';
import { API_BASE_URL } from '@/utils/constants';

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

  async getSessionsByClassGroup(classGroupId: string): Promise<SessionResponse[]> {
    const response = await api.get<SessionResponse[]>(`/sessions/class-group/${classGroupId}`);
    return response.data;
  },

  isExpired(session: SessionResponse): boolean {
    if (session.status !== 'ACTIVE') return true;
    if (!session.qrExpiresAt) return false;
    return new Date(session.qrExpiresAt).getTime() <= Date.now();
  },

  checkAndUpdateStatus(session: SessionResponse): SessionResponse {
    if (session.status === 'ACTIVE' && session.qrExpiresAt) {
      if (new Date(session.qrExpiresAt).getTime() <= Date.now()) {
        return { ...session, status: 'EXPIRED', endedAt: session.qrExpiresAt };
      }
    }
    return session;
  },
};
