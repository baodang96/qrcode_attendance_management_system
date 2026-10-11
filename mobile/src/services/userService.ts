import api from './api';
import { UserData } from '@/types';

export interface CreateUserPayload {
  name: string;
  email: string;
  password?: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
}

export interface UpdateUserPayload {
  name: string;
  email: string;
  role: string;
  gender?: string;
  phone?: string;
  dob?: string;
  status?: boolean;
}

export const userService = {
  async getUsers(): Promise<UserData[]> {
    const res = await api.get<UserData[]>('/admin/users');
    return res.data;
  },

  async createUser(payload: CreateUserPayload): Promise<UserData> {
    const res = await api.post<UserData>('/admin/users', payload);
    return res.data;
  },

  async updateUser(id: string, payload: UpdateUserPayload): Promise<UserData> {
    const res = await api.put<UserData>(`/admin/users/${id}`, payload);
    return res.data;
  },

  async deleteUser(id: string): Promise<void> {
    await api.delete(`/admin/users/${id}`);
  },
};
