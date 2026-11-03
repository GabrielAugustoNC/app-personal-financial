// ============================================================
// Tipos para a tela de Simulação de Quitação Antecipada.
// Genérica — funciona com qualquer compromisso cadastrado.
// ============================================================

// Configuração de quitação informada pelo usuário para um compromisso.
export interface SettlementConfig {
  commitmentId      : string;
  // Cotação de quitação hoje (valor fornecido pelo banco)
  settlementValue   : number;
  // Data da última parcela (YYYY-MM-DD) — usada para calcular a taxa implícita
  lastInstallmentDate: string;
  // Taxa mensal implícita (calculada automaticamente ou ajustável manualmente)
  monthlyRate       : number;
  // Se true, a taxa foi calculada automaticamente via Newton-Raphson
  rateAutoCalculated: boolean;
}

// Uma linha da projeção mensal de saldo.
export interface ProjectionRow {
  monthIndex   : number;
  monthLabel   : string;       // "Nov/26"
  monthDate    : Date;
  cashStart    : number;       // saldo no início do mês
  surplus      : number;       // sobra = renda − despesas do mês
  installments : number;       // total de parcelas pagas no mês (os compromissos selecionados)
  cashEnd      : number;       // saldo ao final = cashStart + surplus − installments
  // Se este mês é o mês de quitação
  canSettle    : boolean;      // caixa >= settlementValue + cushion
  settlementVal: number;       // valor de quitação estimado neste mês
  savings      : number;       // economia se quitar neste mês
}

// Premissas financeiras para a projeção.
export interface ProjectionPremises {
  monthlyNetIncome : number;
  monthlyExpenses  : number;
  cushion          : number;   // colchão mínimo a manter
  currentCash      : number;   // saldo atual em conta
  extraIncome      : number;   // renda extra eventual
}
