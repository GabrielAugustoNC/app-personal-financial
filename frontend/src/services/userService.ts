// userService.ts — acesso aos endpoints de gestão de usuários.
import type { ApiResponse } from '@/types';
import apiClient from './api';

export interface UserInfo {
  id      : string;
  name    : string;
  email   : string;
  is_admin: boolean;
}

export interface CreateUserInput {
  name    : string;
  email   : string;
  password: string;
  is_admin: boolean;
}

class UserService {
  async listUsers(): Promise<UserInfo[]> {
    const res = await apiClient.get<ApiResponse<UserInfo[]>>('/users');
    return res.data.data ?? [];
  }

  async createUser(input: CreateUserInput): Promise<UserInfo> {
    const res = await apiClient.post<ApiResponse<UserInfo>>('/users', input);
    if (!res.data.data) throw new Error('Erro ao criar usuário');
    return res.data.data;
  }

  async importData(fromUserID: string, toUserID: string): Promise<number> {
    const res = await apiClient.post<ApiResponse<{ imported: number }>>('/users/import', {
      from_user_id: fromUserID,
      to_user_id  : toUserID,
    });
    return (res.data as any).imported ?? 0;
  }
}

export const userService = new UserService();
