// ============================================================
// InvestmentService — camada de acesso aos endpoints de investimentos.
// Usa o apiClient configurado (token JWT + envelope ApiResponse<T>).
// ============================================================

import type {
  Investment,
  CreateInvestmentInput,
  UpdateInvestmentInput,
  DepositInput,
  InterestInput,
  DeleteHistoryInput,
  UpdateHistoryInput,
} from '@/types/investment';
import type { ApiResponse } from '@/types';
import apiClient from './api';

class InvestmentService {
  async getAll(): Promise<Investment[]> {
    const res = await apiClient.get<ApiResponse<Investment[]>>('/investments');
    return res.data.data ?? [];
  }

  async create(input: CreateInvestmentInput): Promise<Investment> {
    const res = await apiClient.post<ApiResponse<Investment>>('/investments', input);
    if (!res.data.data) throw new Error('Erro ao criar investimento');
    return res.data.data;
  }

  async update(id: string, input: UpdateInvestmentInput): Promise<Investment> {
    const res = await apiClient.put<ApiResponse<Investment>>(`/investments/${id}`, input);
    if (!res.data.data) throw new Error('Erro ao atualizar investimento');
    return res.data.data;
  }

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/investments/${id}`);
  }

  async deposit(id: string, input: DepositInput): Promise<Investment> {
    const res = await apiClient.post<ApiResponse<Investment>>(`/investments/${id}/deposit`, input);
    if (!res.data.data) throw new Error('Erro ao registrar aporte');
    return res.data.data;
  }

  async interest(id: string, input: InterestInput): Promise<Investment> {
    const res = await apiClient.post<ApiResponse<Investment>>(`/investments/${id}/interest`, input);
    if (!res.data.data) throw new Error('Erro ao registrar rendimento');
    return res.data.data;
  }

  async accrue(id: string): Promise<{ data: Investment; accrued: number }> {
    const res = await apiClient.post<ApiResponse<Investment> & { accrued: number }>(`/investments/${id}/accrue`);
    if (!res.data.data) throw new Error('Erro ao calcular rendimentos automáticos');
    return { data: res.data.data, accrued: res.data.accrued ?? 0 };
  }

  async deleteHistoryEntry(id: string, input: DeleteHistoryInput): Promise<Investment> {
    const res = await apiClient.delete<ApiResponse<Investment>>(`/investments/${id}/history`, { data: input });
    if (!res.data.data) throw new Error('Erro ao excluir entrada do histórico');
    return res.data.data;
  }

  async updateHistoryEntry(id: string, input: UpdateHistoryInput): Promise<Investment> {
    const res = await apiClient.put<ApiResponse<Investment>>(`/investments/${id}/history`, input);
    if (!res.data.data) throw new Error('Erro ao atualizar entrada do histórico');
    return res.data.data;
  }
}

export const investmentService = new InvestmentService();
