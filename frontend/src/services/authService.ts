import api from './api';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
}

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
}

export const authService = {
  async login(request: LoginRequest): Promise<LoginResponse> {
    const response = await api.post<LoginResponse>('/auth/login', request);
    const data = response.data;
    localStorage.setItem('accessToken', data.accessToken);
    localStorage.setItem('user', JSON.stringify({
      id: data.userId,
      name: data.name,
      email: data.email,
      role: data.role,
      gender: data.gender || 'Nam',
    }));
    return data;
  },

  logout(): void {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');
  },

  getToken(): string | null {
    return localStorage.getItem('accessToken');
  },

  getUser(): UserInfo | null {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  isAuthenticated(): boolean {
    return !!this.getToken();
  },

  async getCurrentUser(): Promise<UserInfo> {
    const response = await api.get<UserInfo>('/users/me');
    return response.data;
  },
};
