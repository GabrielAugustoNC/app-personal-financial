// ============================================================
// Tipos para a tela de Simulação de Quitação Antecipada.
// Baseado na planilha Plano_Quitacao_Emprestimos.xlsx (02/11/2026).
// ============================================================

// Dados estáticos de um empréstimo bancário cadastrado para quitação.
export interface LoanContract {
  id              : string;
  name            : string;
  bank            : string;
  order           : number;           // Ordem de quitação (1 = mais urgente)
  installmentAmount: number;          // Valor da parcela normal
  remainingInstallments: number;      // Parcelas restantes a partir de nov/2026
  monthlyRate     : number;           // Taxa implícita a.m.
  settlementToday : number;           // Valor de quitação na cotação atual
  calibrationFactor: number;          // Fator de ajuste do valor presente
  source          : string;           // Fonte do dado
  category        : string;           // Categoria do compromisso vinculado
}

// Estado de progresso de um contrato no plano mensal.
export interface LoanProgress {
  contractId      : string;
  settled         : boolean;
  settlementMonth : string | null;    // Ex: "Mai/27"
  settlementAmount: number;
  savings         : number;           // Economia vs pagar normalmente
}

// Uma linha do plano mensal.
export interface PlanRow {
  index           : number;           // 0 = Nov/26, 1 = Dez/26, ...
  month           : string;           // "Nov/26"
  surplus         : number;           // Sobra do mês
  cashStart       : number;           // Caixa no início do mês
  cashBeforeDecision: number;         // Caixa antes de decidir (início + sobra)
  targetLoan      : string;           // Nome do empréstimo-alvo
  estimatedSettlement: number;        // Valor de quitação estimado
  cashGoal        : number;           // Meta de caixa (colchão + quitação)
  shortfall       : number;           // Quanto falta para a meta
  action          : string;           // Ação do mês
  settlementPaid  : number;           // Quitação paga
  carDownPayment  : number;           // Entrada do carro paga
  cashEnd         : number;           // Caixa no fim
  bradescoSettled : boolean;
  nubank2Settled  : boolean;
  nubank1Settled  : boolean;
  carBought       : boolean;
  monthlySavings  : number;           // Economia no mês
  cumulativeSavings: number;          // Economia acumulada
  installmentsPaid: number;           // Parcelas pagas no mês (valor)
}

// Premissas do plano — base do cálculo.
export interface PlanPremises {
  monthlyNetIncome    : number;       // Renda líquida mensal
  monthlyAvgExpense   : number;       // Despesa média mensal
  cushion             : number;       // Colchão mínimo em conta
  currentCash         : number;       // Caixa hoje
  extraIncome         : number;       // Renda extra mensal (opcional)
  personalDebtInstallment: number;    // Parcela dívida pessoal
  personalDebtTotal   : number;       // Total de parcelas dívida pessoal
  carValue            : number;       // Valor do carro
  carMinDownPaymentPct: number;       // % mínima de entrada
  carFinancingRate    : number;       // Taxa do financiamento a.m.
  carFinancingMonths  : number;       // Prazo do financiamento
  minMonthToBuyCar    : number;       // Mês mínimo para comprar (índice no plano)
}

// Resultado consolidado da simulação.
export interface SettlementPlan {
  premises        : PlanPremises;
  rows            : PlanRow[];
  totalSettlement : number;           // Total pago em quitações
  totalSavings    : number;           // Economia total estimada
  bradescoMonth   : string | null;
  nubank2Month    : string | null;
  nubank1Month    : string | null;
  carMonth        : string | null;
  planEndMonth    : string | null;
}

// Input do usuário para recalcular o plano.
export interface SimulationInput {
  monthlyNetIncome    : number;
  monthlyAvgExpense   : number;
  cushion             : number;
  currentCash         : number;
  extraIncome         : number;
  carValue            : number;
  carMinDownPaymentPct: number;
  carFinancingRate    : number;
  carFinancingMonths  : number;
  minMonthToBuyCar    : number;
}
