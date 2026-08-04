// ============================================================
// financialCalculations.ts — Funções utilitárias puras para
// cálculos financeiros do redesign premium.
// Sem dependências externas — apenas Date nativo.
// ============================================================

import type { Transaction } from '@/types/index';
import type { Commitment }  from '@/types/commitment';
import type { AnalyticsOverview } from '@/types/analytics';

// ---- Tipos auxiliares ----

export interface TransactionGroupItem {
  group        : string;
  transactions : Transaction[];
  totalIncome  : number;
  totalExpense : number;
}

// ---- Agrupamento temporal ----

/**
 * Classifica uma data ISO em um rótulo temporal:
 * 'Hoje' | 'Ontem' | 'Esta Semana' | 'Este Mês' | 'Mmm YYYY'
 */
export function getTemporalLabel(dateStr: string): string {
  const txDate  = new Date(dateStr);
  const now     = new Date();

  const toDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const todayD  = toDay(now);
  const txDay   = toDay(txDate);
  const diffMs  = todayD.getTime() - txDay.getTime();
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffDays === 0) return 'Hoje';
  if (diffDays === 1) return 'Ontem';

  // Início da semana corrente (domingo = 0)
  const weekStart = new Date(todayD);
  weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  if (txDay >= weekStart) return 'Esta Semana';

  // Início do mês corrente
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  if (txDay >= monthStart) return 'Este Mês';

  // Meses anteriores
  const MONTHS = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
  return `${MONTHS[txDate.getMonth()]} ${txDate.getFullYear()}`;
}

/**
 * Agrupa um array de transações por rótulo temporal, calculando
 * totais de receita e despesa por grupo.
 */
export function groupTransactions(transactions: Transaction[]): TransactionGroupItem[] {
  const map = new Map<string, Transaction[]>();

  // Ordena por data decrescente antes de agrupar
  const sorted = [...transactions].sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );

  for (const tx of sorted) {
    const label = getTemporalLabel(tx.date);
    if (!map.has(label)) map.set(label, []);
    map.get(label)!.push(tx);
  }

  // Ordem de exibição preferida
  const ORDER = ['Hoje', 'Ontem', 'Esta Semana', 'Este Mês'];

  const result: TransactionGroupItem[] = [];

  // Primeiro os grupos ordenados
  for (const label of ORDER) {
    if (map.has(label)) {
      const txs = map.get(label)!;
      result.push({
        group       : label,
        transactions: txs,
        totalIncome : txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        totalExpense: txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      });
      map.delete(label);
    }
  }

  // Depois os grupos de meses anteriores (já em ordem por ser sorted acima)
  for (const [label, txs] of map) {
    result.push({
      group       : label,
      transactions: txs,
      totalIncome : txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0),
      totalExpense: txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    });
  }

  return result;
}

// ---- Sparklines ----

/**
 * Retorna array de 7 valores representando os últimos 7 dias
 * para o tipo especificado (income, expense ou balance).
 * Índice 0 = 6 dias atrás, índice 6 = hoje.
 */
export function calcSparkline(
  transactions: Transaction[],
  type: 'income' | 'expense' | 'balance'
): number[] {
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(today);
    day.setDate(day.getDate() - (6 - i));
    const dayStr = day.toISOString().substring(0, 10);

    const dayTxs = transactions.filter(t => t.date.startsWith(dayStr));

    if (type === 'income') {
      return dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    }
    if (type === 'expense') {
      return dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    }
    // balance: income - expense do dia
    const inc = dayTxs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = dayTxs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    return inc - exp;
  });
}

// ---- Variação vs mês anterior ----

export interface PeriodVariation {
  change   : number;          // Variação percentual (pode ser negativo)
  direction: 'up' | 'down' | 'stable';
}

/**
 * Calcula a variação percentual agregada de receitas ou despesas
 * comparando o mês atual com o mês anterior, usando month_comparison.
 */
export function calcPeriodVariation(
  overview: AnalyticsOverview | null,
  type: 'income' | 'expense'
): PeriodVariation {
  if (!overview) return { change: 0, direction: 'stable' };

  const items = overview.month_comparison.filter(c => c.type === type);
  if (items.length === 0) return { change: 0, direction: 'stable' };

  const currentTotal  = items.reduce((s, i) => s + i.current_month, 0);
  const previousTotal = items.reduce((s, i) => s + i.last_month, 0);

  if (previousTotal === 0) return { change: 0, direction: 'stable' };

  const change = Math.round(((currentTotal - previousTotal) / previousTotal) * 100);
  return {
    change,
    direction: change > 5 ? 'up' : change < -5 ? 'down' : 'stable',
  };
}

// ---- Compromissos ----

/**
 * Calcula a data do próximo vencimento de um compromisso.
 * Fórmula: start_date + (paid_installments * 30 dias)
 */
export function calcNextDue(c: Commitment): Date {
  const start     = new Date(c.start_date);
  const daysAdded = c.paid_installments * 30;
  return new Date(start.getTime() + daysAdded * 86400000);
}

/**
 * Retorna o número de dias até o próximo vencimento.
 * Negativo = já vencido. Zero = vence hoje.
 */
export function daysUntilDue(c: Commitment): number {
  const due   = calcNextDue(c);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.ceil((due.getTime() - today.getTime()) / 86400000);
}

// ---- Taxa de poupança ----

/**
 * Calcula a taxa de poupança percentual: (receita - despesa) / receita * 100
 * Retorna 0 se receita for 0 para evitar divisão por zero.
 */
export function calcSavingsRate(income: number, expenses: number): number {
  if (income <= 0) return 0;
  return Math.round(((income - expenses) / income) * 100);
}
