import type { Commitment, CreateCommitmentInput } from '@/types/commitment';
import type { ApiResponse } from '@/types';
import apiClient from './api';

class CommitmentService {
  async getAll(): Promise<Commitment[]> {
    const res = await apiClient.get<ApiResponse<Commitment[]>>('/commitments');
    return res.data.data ?? [];
  }

  async create(input: CreateCommitmentInput): Promise<Commitment> {
    const res = await apiClient.post<ApiResponse<Commitment>>('/commitments', input);
    if (!res.data.data) throw new Error('Erro ao criar compromisso');
    return res.data.data;
  }

  async update(id: string, input: CreateCommitmentInput): Promise<Commitment> {
    const res = await apiClient.put<ApiResponse<Commitment>>(`/commitments/${id}`, input);
    if (!res.data.data) throw new Error('Erro ao atualizar compromisso');
    return res.data.data;
  }

  async pay(id: string): Promise<Commitment> {
    const res = await apiClient.patch<ApiResponse<Commitment>>(`/commitments/${id}/pay`);
    if (!res.data.data) throw new Error('Erro ao abater parcela');
    return res.data.data;
  }

  async undo(id: string): Promise<Commitment> {
    const res = await apiClient.patch<ApiResponse<Commitment>>(`/commitments/${id}/undo`);
    if (!res.data.data) throw new Error('Erro ao desfazer pagamento');
    return res.data.data;
  }

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/commitments/${id}`);
  }
}

export const commitmentService = new CommitmentService();
