import api from './api';
import { LoginRequest, LoginResponse, UserInfo } from '@/types';

export const authService = {
  async login(request: LoginRequest): Promise<LoginResponse> {
    const response = await api.post<LoginResponse>('/auth/login', request);
    return response.data;
  },

  async getCurrentUser(): Promise<UserInfo> {
    const response = await api.get<UserInfo>('/users/me');
    return response.data;
  },
};
