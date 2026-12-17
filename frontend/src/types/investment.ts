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
  id          : string;
  name        : string;
  monthly_rate: number;   // ex: 0.01 = 1%
  rate_low    : number;
  rate_high   : number;
  goal_amount : number;
  goal_custom : boolean;
  balance     : number;
  history     : InvestmentEntry[];
  created_at  : string;
  updated_at  : string;
}

// CreateInvestmentInput define os dados para criar um investimento.
// goal_amount ausente/zero ativa a escada de metas progressivas automática.
export interface CreateInvestmentInput {
  name        : string;
  monthly_rate: number;
  goal_amount?: number;
}

// UpdateInvestmentInput define os campos editáveis de um investimento.
// Todos opcionais — apenas os enviados serão atualizados no backend.
export interface UpdateInvestmentInput {
  name        ?: string;
  monthly_rate?: number;
  goal_amount ?: number;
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
