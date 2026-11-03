// ============================================================
// settlementSimulationService — CRUD de simulações de quitação salvas.
// Endpoint: /api/settlement-simulations
// ============================================================

import apiClient from './api';
import type { ApiResponse } from '@/types';
import type { SettlementConfig } from '@/types/settlement';

// Espelha models.SettlementPremises do backend (snake_case Go/JSON).
export interface SavedSimulationPremises {
  monthly_net_income: number;
  monthly_expenses  : number;
  cushion           : number;
  current_cash      : number;
  extra_income      : number;
}

// Espelha models.SettlementSimulation do backend.
export interface SavedSimulation {
  id         : string;
  user_id    : string;
  name       : string;
  premises   : SavedSimulationPremises;
  configs    : SavedSimulationConfig[];
  created_at : string;
  updated_at : string;
}

// Espelha models.SettlementSimulationConfig do backend.
// Os nomes de campos seguem o snake_case do JSON Go.
export interface SavedSimulationConfig {
  commitment_id          : string;
  commitment_name        : string;
  settlement_value       : number;
  last_installment_date  : string;
  monthly_rate           : number;
  rate_auto_calculated   : boolean;
}

export interface SaveSimulationInput {
  name    : string;
  premises: SavedSimulationPremises;
  configs : SavedSimulationConfig[];
}

// Converte o SettlementConfig do frontend para o formato do backend.
export function toBackendConfig(cfg: SettlementConfig, commitmentName: string): SavedSimulationConfig {
  return {
    commitment_id         : cfg.commitmentId,
    commitment_name       : commitmentName,
    settlement_value      : cfg.settlementValue,
    last_installment_date : cfg.lastInstallmentDate,
    monthly_rate          : cfg.monthlyRate,
    rate_auto_calculated  : cfg.rateAutoCalculated,
  };
}

// Converte SavedSimulationConfig (backend) de volta para SettlementConfig (frontend).
export function toFrontendConfig(saved: SavedSimulationConfig): SettlementConfig {
  return {
    commitmentId         : saved.commitment_id,
    settlementValue      : saved.settlement_value,
    lastInstallmentDate  : saved.last_installment_date,
    monthlyRate          : saved.monthly_rate,
    rateAutoCalculated   : saved.rate_auto_calculated,
  };
}

class SettlementSimulationService {
  private readonly endpoint = '/settlement-simulations';

  async getAll(): Promise<SavedSimulation[]> {
    const res = await apiClient.get<ApiResponse<SavedSimulation[]>>(this.endpoint);
    return res.data.data ?? [];
  }

  async create(input: SaveSimulationInput): Promise<SavedSimulation> {
    const res = await apiClient.post<ApiResponse<SavedSimulation>>(this.endpoint, input);
    if (!res.data.data) throw new Error('Erro ao salvar simulação');
    return res.data.data;
  }

  async update(id: string, input: SaveSimulationInput): Promise<SavedSimulation> {
    const res = await apiClient.put<ApiResponse<SavedSimulation>>(`${this.endpoint}/${id}`, input);
    if (!res.data.data) throw new Error('Erro ao atualizar simulação');
    return res.data.data;
  }

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${this.endpoint}/${id}`);
  }
}

export const settlementSimulationService = new SettlementSimulationService();
