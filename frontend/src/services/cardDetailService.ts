// ============================================================
// services/cardDetailService.ts — acesso aos endpoints de
// detalhe de fatura de cartão de crédito.
// ============================================================

import apiClient from './api';
import type { ApiResponse }           from '@/types';
import type { CardDetail, ImportCardDetailInput } from '@/types/cardDetail';

class CardDetailService {
  async getByTransaction(transactionId: string): Promise<CardDetail | null> {
    const res = await apiClient.get<ApiResponse<CardDetail>>(
      `/transactions/${transactionId}/card-details`
    );
    return res.data.data ?? null;
  }

  async import(transactionId: string, input: ImportCardDetailInput): Promise<CardDetail> {
    const res = await apiClient.post<ApiResponse<CardDetail>>(
      `/transactions/${transactionId}/card-details`,
      input
    );
    if (!res.data.data) throw new Error('Erro ao importar detalhes do cartão');
    return res.data.data;
  }
}

export const cardDetailService = new CardDetailService();
