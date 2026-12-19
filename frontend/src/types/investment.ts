// ============================================================
// Tipos de investimentos — contratos espelhados do backend Go.
// Cada aporte/rendimento gera um snapshot no histórico do investimento.
// ============================================================

// InvestmentEntry é um snapshot do histórico: saldo após a operação.
export interface InvestmentEntry {
  date   : string;
  amount : number;
  balance: number;
  type   : 'deposit' | 'interest';
  note   : string;
}

// Investment representa um investimento acompanhado pelo usuário.
export interface Investment {
  id             : string;
  name           : string;
  investment_type: InvestmentType;
  monthly_rate   : number;   // ex: 0.01 = 1%
  rate_low       : number;
  rate_high      : number;
  goal_amount    : number;
  goal_custom    : boolean;
  balance        : number;
  history        : InvestmentEntry[];
  created_at     : string;
  updated_at     : string;
}

// Tipos de investimento suportados.
export type InvestmentType =
  | 'renda_fixa'
  | 'renda_variavel'
  | 'fundo'
  | 'cripto'
  | 'outro';

export const INVESTMENT_TYPE_LABELS: Record<InvestmentType, string> = {
  renda_fixa     : 'Renda Fixa',
  renda_variavel : 'Renda Variável',
  fundo          : 'Fundo',
  cripto         : 'Cripto',
  outro          : 'Outro',
};

export const INVESTMENT_TYPE_COLORS: Record<InvestmentType, string> = {
  renda_fixa     : '#10B981',
  renda_variavel : '#A855F7',
  fundo          : '#4D9EFF',
  cripto         : '#F59E0B',
  outro          : '#8888AA',
};

// CreateInvestmentInput define os dados para criar um investimento.
export interface CreateInvestmentInput {
  name           : string;
  investment_type: InvestmentType;
  monthly_rate   : number;
  goal_amount   ?: number;
}

// UpdateInvestmentInput define os campos editáveis de um investimento.
export interface UpdateInvestmentInput {
  name           ?: string;
  investment_type?: InvestmentType;
  monthly_rate   ?: number;
  goal_amount    ?: number;
}

// DepositInput é o payload de registro de aporte.
export interface DepositInput {
  amount: number;
  date ?: string;
  note ?: string;
}

// InterestInput é o payload de registro de rendimento do período.
export interface InterestInput {
  amount: number;
  date ?: string;
}

export interface AccrueResult {
  success: boolean;
  data   : Investment;
  accrued: number;
}

export interface DeleteHistoryInput {
  date: string;
  type: 'interest' | 'deposit';
}

export interface UpdateHistoryInput {
  date  : string;
  amount: number;
}
