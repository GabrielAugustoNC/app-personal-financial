// ============================================================
// Tipos do relatório anual — espelham as structs Go do backend.
// ============================================================

import type { MonthlyEvolution, CategoryBreakdown } from './analytics';

// AnnualReport consolida todas as métricas de um ano específico.
export interface AnnualReport {
  year               : number;
  total_income       : number;
  total_expenses     : number;
  net_balance        : number;
  savings_rate       : number;       // % poupada do total recebido
  positive_months    : number;       // meses com saldo positivo
  negative_months    : number;       // meses com saldo negativo
  best_month         : MonthlyEvolution;
  worst_month        : MonthlyEvolution;
  monthly_breakdown  : MonthlyEvolution[];
  top_categories     : CategoryBreakdown[];
  avg_monthly_income : number;
  avg_monthly_expense: number;
}
