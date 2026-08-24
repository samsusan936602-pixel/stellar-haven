import { apiClient } from './apiClient';
import { User } from '@/lib/types';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface AuthResponse {
  user: User;
  token: string;
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiClient.post<AuthResponse>('/api/auth/login', payload),

  register: (payload: RegisterPayload) =>
    apiClient.post<AuthResponse>('/api/auth/register', payload),

  logout: (token: string) =>
    apiClient.post<{ success: boolean }>('/api/auth/logout', undefined, token),

  getProfile: (token: string) =>
    apiClient.get<User>('/api/auth/me', token),

  updateProfile: (token: string, data: Partial<User>) =>
    apiClient.put<User>('/api/auth/me', data, token),

  refreshToken: (token: string) =>
    apiClient.post<AuthResponse>('/api/auth/refresh', undefined, token),
};
